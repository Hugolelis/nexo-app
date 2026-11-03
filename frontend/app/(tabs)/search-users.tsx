import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  Pressable,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS, SPACING, RADIUS, FONT } from '../../constants';
import ErrorState from '../../components/ErrorState';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useSafeBack } from '../../hooks/useSafeBack';
import { searchApi, type SearchUser } from '../../services/search';
import { socialApi } from '../../services/social';
import { ApiError, resolveMediaUrl } from '../../services/api';

const SEARCH_DEBOUNCE_MS = 400;

export default function SearchUsersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const goBack = useSafeBack();
  const { token } = useAuth();
  const { showError } = useToast();

  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<SearchUser[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [followSavingId, setFollowSavingId] = useState<number | null>(null);

  const trimmedQuery = query.trim();
  const tooShort = trimmedQuery.length === 1;

  // Bumped on every new search so a slow, older response can't overwrite (or be
  // appended to) the results of what the user typed afterwards.
  const requestId = useRef(0);

  const load = useCallback(
    async (q: string) => {
      if (!token) return;
      const id = ++requestId.current;
      setLoading(true);
      setError(false);
      try {
        const page = q
          ? await searchApi.users(token, { q })
          : await searchApi.users(token, { suggested: true });
        if (id !== requestId.current) return;
        setUsers(page.data);
        setCursor(page.nextCursor);
      } catch {
        if (id === requestId.current) setError(true);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    if (tooShort) return;
    const timer = setTimeout(() => load(trimmedQuery), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [trimmedQuery, tooShort, load]);

  async function loadMore() {
    if (!token || cursor === null || loadingMore || loading) return;
    const id = requestId.current;
    setLoadingMore(true);
    try {
      const page = trimmedQuery
        ? await searchApi.users(token, { q: trimmedQuery, cursor })
        : await searchApi.users(token, { suggested: true, cursor });
      if (id !== requestId.current) return;
      setUsers((prev) => [...prev, ...page.data]);
      setCursor(page.nextCursor);
    } catch {
      // best-effort; onEndReached will simply fire again on next scroll
    } finally {
      setLoadingMore(false);
    }
  }

  async function toggleFollow(entry: SearchUser) {
    if (!token || followSavingId !== null) return;
    const next = !entry.isFollowing;
    setUsers((prev) => prev.map((u) => (u.id === entry.id ? { ...u, isFollowing: next } : u)));
    setFollowSavingId(entry.id);
    try {
      if (next) {
        await socialApi.follow(token, entry.username);
      } else {
        await socialApi.unfollow(token, entry.username);
      }
    } catch (error) {
      setUsers((prev) => prev.map((u) => (u.id === entry.id ? { ...u, isFollowing: !next } : u)));
      showError(error instanceof ApiError ? error.message : 'Não foi possível atualizar o follow.');
    } finally {
      setFollowSavingId(null);
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bodyBackground} />

      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.backButton} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={COLORS.text} />
        </Pressable>
        <Text style={styles.title}>BUSCAR PESSOAS</Text>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por usuário..."
          placeholderTextColor={COLORS.textSecondary}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
        />
      </View>

      {tooShort ? (
        <Text style={styles.hintText}>Digite ao menos 2 caracteres para buscar.</Text>
      ) : loading && users.length === 0 ? (
        <ActivityIndicator color={COLORS.nexoBlue} style={{ marginTop: SPACING.xl }} />
      ) : error ? (
        <View style={[styles.centered, { paddingHorizontal: SPACING.lg }]}>
          <ErrorState message="Não foi possível carregar os usuários." onRetry={() => load(trimmedQuery)} />
        </View>
      ) : (
        <>
          {!trimmedQuery && (
            <Text style={styles.sectionLabel}>SUGESTÕES</Text>
          )}
          <FlatList
            data={users}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            onEndReachedThreshold={0.4}
            onEndReached={loadMore}
            ListEmptyComponent={
              <Text style={styles.emptyText}>
                {trimmedQuery ? 'Nenhum usuário encontrado.' : 'Nenhuma sugestão no momento.'}
              </Text>
            }
            ListFooterComponent={
              loadingMore ? (
                <ActivityIndicator color={COLORS.nexoBlue} style={styles.footerSpinner} />
              ) : null
            }
            renderItem={({ item }) => {
              const initials = item.username.slice(0, 2).toUpperCase();
              return (
                <Pressable
                  style={styles.row}
                  onPress={() => router.push(`/user/${item.username}`)}
                >
                  <View style={styles.avatar}>
                    {item.photo ? (
                      <Image
                        source={{ uri: resolveMediaUrl(item.photo)! }}
                        style={styles.avatarImage}
                        contentFit="cover"
                      />
                    ) : (
                      <Text style={styles.avatarText}>{initials}</Text>
                    )}
                  </View>

                  <View style={styles.rowInfo}>
                    <Text style={styles.rowUsername} numberOfLines={1} ellipsizeMode="tail">
                      {item.username}
                    </Text>
                    <Text style={styles.rowMeta} numberOfLines={1} ellipsizeMode="tail">
                      {item.bio
                        ? item.bio
                        : `${item.followersCount} ${item.followersCount === 1 ? 'seguidor' : 'seguidores'}`}
                    </Text>
                  </View>

                  <Pressable
                    style={[styles.followButton, item.isFollowing && styles.followButtonActive]}
                    onPress={() => toggleFollow(item)}
                    disabled={followSavingId === item.id}
                    hitSlop={8}
                  >
                    <Text
                      style={[styles.followButtonText, item.isFollowing && styles.followButtonTextActive]}
                    >
                      {item.isFollowing ? 'SEGUINDO' : 'SEGUIR'}
                    </Text>
                  </Pressable>
                </Pressable>
              );
            }}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bodyBackground,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: {
    fontFamily: FONT.family.display,
    fontSize: FONT.subtitle,
    color: COLORS.text,
    letterSpacing: 1,
  },
  searchContainer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  searchInput: {
    fontFamily: FONT.family.body,
    height: 52,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    color: COLORS.text,
    fontSize: FONT.text,
  },
  hintText: {
    fontFamily: FONT.family.body,
    color: COLORS.textMuted,
    fontSize: FONT.small,
    textAlign: 'center',
    marginTop: SPACING.xl,
    paddingHorizontal: SPACING.lg,
  },
  sectionLabel: {
    fontFamily: FONT.family.display,
    color: COLORS.nexoBlue,
    fontSize: FONT.caption,
    letterSpacing: 2,
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  listContent: {
    padding: SPACING.lg,
    paddingTop: 0,
    gap: SPACING.sm,
    flexGrow: 1,
  },
  emptyText: {
    fontFamily: FONT.family.body,
    color: COLORS.textMuted,
    fontSize: FONT.small,
    textAlign: 'center',
    marginTop: SPACING.xl,
  },
  footerSpinner: {
    marginTop: SPACING.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface2,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.sm,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: COLORS.nexoBlue,
    backgroundColor: COLORS.surface3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    fontFamily: FONT.family.display,
    color: COLORS.nexoBlue,
    fontSize: FONT.small,
    letterSpacing: 0.5,
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  rowUsername: {
    fontFamily: FONT.family.display,
    color: COLORS.text,
    fontSize: FONT.text,
    letterSpacing: 0.5,
  },
  rowMeta: {
    fontFamily: FONT.family.body,
    color: COLORS.textMuted,
    fontSize: FONT.caption,
  },
  followButton: {
    borderWidth: 1,
    borderColor: COLORS.nexoBlue,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  },
  followButtonActive: {
    backgroundColor: COLORS.surface3,
    borderColor: COLORS.borderLight,
  },
  followButtonText: {
    fontFamily: FONT.family.display,
    color: COLORS.nexoBlue,
    fontSize: FONT.caption,
    letterSpacing: 0.5,
  },
  followButtonTextActive: {
    color: COLORS.textSecondary,
  },
});
