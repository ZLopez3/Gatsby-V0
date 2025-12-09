import { PrismaNeon } from "@prisma/adapter-neon"

const connectionString = process.env.DATABASE_URL!
export const adapter = new PrismaNeon({ connectionString })

// For Prisma Migrate - Prisma 7 requires this format
export default {
  datasource: {
    url: connectionString,
  },
}

