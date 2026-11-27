import { CheckStateEntity, CheckStateModel, CheckStateSchema } from '@entities/check-state.entity';
import { StatusRecordEntity, StatusRecordModel, StatusRecordSchema } from '@entities/status-record.entity';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Connection, createConnection } from 'mongoose';

export interface TestDatabase {
  connection: Connection;
  statusRecordModel: StatusRecordModel;
  checkStateModel: CheckStateModel;
  clear(): Promise<void>;
  stop(): Promise<void>;
}

// A real MongoDB in memory: the queries and the aggregation are the logic under test.
export async function startTestDatabase(): Promise<TestDatabase> {
  const server = await MongoMemoryServer.create();
  const connection = await createConnection(server.getUri(), { dbName: 'statuspage-test' }).asPromise();

  const statusRecordModel = connection.model(StatusRecordEntity.name, StatusRecordSchema) as unknown as StatusRecordModel;
  const checkStateModel = connection.model(CheckStateEntity.name, CheckStateSchema) as unknown as CheckStateModel;
  await Promise.all([statusRecordModel.init(), checkStateModel.init()]);

  return {
    connection,
    statusRecordModel,
    checkStateModel,
    clear: async () => {
      await Promise.all([statusRecordModel.deleteMany({}), checkStateModel.deleteMany({})]);
    },
    stop: async () => {
      await connection.close();
      await server.stop();
    },
  };
}
