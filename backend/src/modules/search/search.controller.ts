import type { FastifyReply, FastifyRequest } from 'fastify';
import type { UserTokenPayload } from '../../shared/utils/jwt/jwt.interfaces.js';
import type { SearchUsersQuery } from './search.interfaces.js';
import { SearchService } from './search.service.js';

export class SearchController {
    static async searchUsers(req: FastifyRequest, reply: FastifyReply) {
        const tokenUser = req.user as UserTokenPayload;
        const { q, cursor, limit, suggested } = req.query as SearchUsersQuery;
        const response = await SearchService.searchUsers(tokenUser.id, q, cursor, limit, suggested);
        return reply.status(200).send(response);
    }
}
