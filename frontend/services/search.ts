import { apiFetch } from './api';
import { toQuery } from './games';

export type SearchUser = {
  id: number;
  username: string;
  photo: string | null;
  bio: string | null;
  followersCount: number;
  isFollowing: boolean;
};

export type SearchUsersResponse = {
  data: SearchUser[];
  total: number;
  hasMore: boolean;
  nextCursor: string | null;
};

export const searchApi = {
  users(
    token: string,
    params: { q?: string; cursor?: string; limit?: number; suggested?: boolean },
  ) {
    return apiFetch<SearchUsersResponse>(`/search/users${toQuery(params)}`, { token });
  },
};
