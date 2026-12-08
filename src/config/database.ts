// nyambungin prisma ke mysql di docker pake driver mariadb + pool biar koneksi stabil
import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import mariadb from 'mariadb';
import 'dotenv/config';

// parse database_url: mysql://user:pass@host:port/dbname
const url = new URL(process.env.DATABASE_URL!);

const pool = mariadb.createPool({
    host: url.hostname,
    port: Number(url.port) || 3306,
    user: url.username,
    password: url.password,
    database: url.pathname.replace('/', ''),
    connectionLimit: 5,
    allowPublicKeyRetrieval: true,
});

const adapter = new PrismaMariaDb(pool);
export const prisma = new PrismaClient({ adapter });
