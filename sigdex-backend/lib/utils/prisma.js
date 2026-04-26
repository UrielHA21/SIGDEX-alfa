"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.prisma = void 0;
const client_1 = require("@prisma/client");
const globalForPrisma = global;
exports.prisma = globalForPrisma.prisma ||
    new client_1.PrismaClient(); // Puede ir vacío o con { log: ['query'] }, pero nada más.
if (process.env.NODE_ENV !== 'production')
    globalForPrisma.prisma = exports.prisma;
exports.default = exports.prisma; // Added default export to maintain compatibility with existing index.ts
//# sourceMappingURL=prisma.js.map