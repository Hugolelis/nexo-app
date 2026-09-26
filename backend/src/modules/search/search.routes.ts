import type { FastifyInstance } from 'fastify';
import { checkToken } from '../../shared/middlewares/check_token.js';
import { SearchController } from './search.controller.js';
import { searchUsersSchemaSwagger } from './search.swagger.js';

export async function searchRoutes(app: FastifyInstance) {
    app.get(
        '/users',
        { ...searchUsersSchemaSwagger, preHandler: [checkToken] },
        SearchController.searchUsers,
    );
}
