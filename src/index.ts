import 'reflect-metadata'
import 'dotenv/config'

import { Credentials, NetzOoeApiClient } from 'netz-ooe-api-client'
import { AppDataSource } from './data-source'
import { MeterMetadata } from './entity/MeterMetadata'
import { MeterRepository } from './repository/MeterRepository'
import { NetzOoeSync } from './NetzOoeSync'

const credentials: Credentials = {
  'j_username': process.env.NETZ_OOE_USERNAME,
  'j_password': process.env.NETZ_OOE_PASSWORD
}

async function main() {
  console.log(`Initiating sync at ${new Date().toISOString()}.`)
  const pastDaysToSync: number = process.env.PAST_DAYS_TO_SYNC ? parseInt(process.env.PAST_DAYS_TO_SYNC) : 7
  const datasource = AppDataSource
  try {
    await datasource.initialize()
    const syncHandler = new NetzOoeSync(
      new MeterRepository(datasource),
      datasource.getRepository(MeterMetadata),
      new NetzOoeApiClient(credentials),
      pastDaysToSync)
    await syncHandler.doSync()
  } finally {
    // destroy() on a DataSource that never connected throws and would mask the real error
    if (datasource.isInitialized) await datasource.destroy()
  }
}

/** One line per error in the cause chain; never the raw objects, which can carry request config. */
function describeError(error: unknown): string {
  const lines: string[] = []
  let current: unknown = error
  for (let depth = 0; current !== undefined && depth < 5; depth++) {
    lines.push(current instanceof Error ? `${current.name}: ${current.message}` : String(current))
    current = current instanceof Error ? (current as { cause?: unknown }).cause : undefined
  }
  return lines.join('\n  caused by ')
}

main()
  .then(() => console.log(`Finished sync at ${new Date().toISOString()}.`))
  .catch((error) => {
    console.error(`Sync failed at ${new Date().toISOString()}: ${describeError(error)}`)
    process.exitCode = 1
  })
