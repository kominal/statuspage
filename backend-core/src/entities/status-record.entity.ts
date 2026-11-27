import { getRecordRetentionDays } from '@helpers/environment';
import { BaseEntity } from '@kominal/common-nestjs';
import { HealthServiceStatus, Status } from '@models/status.model';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Model, SchemaTypes } from 'mongoose';

/** The result of one probe of one check. Written every minute, read for the status and the latency history. */
// The collection name predates the "Entity" suffix of the class; it keeps the existing data readable.
@Schema({ collection: 'statusrecords' })
export class StatusRecordEntity extends BaseEntity {
  @Prop() public groupSlug: string;
  @Prop() public projectSlug: string;
  @Prop() public checkSlug: string;
  @Prop() public time: Date;
  /** HTTP status of the answer; 0 when there was none (timeout, DNS, TLS, connection refused). */
  @Prop() public statusCode: number;
  /** Milliseconds until the answer arrived; 0 when there was none. */
  @Prop() public latency: number;
  /** Missing on records written before the status was stored; `recordStatus` derives it for those. */
  @Prop({ type: String }) public status?: Status;
  /** For health checks: `{ services }` as reported by the endpoint. Older records hold the endpoint's whole body. */
  @Prop({ type: SchemaTypes.Mixed }) public data?: { services?: HealthServiceStatus[] };
}

export type StatusRecordModel = Model<StatusRecordEntity>;

export const StatusRecordSchema = SchemaFactory.createForClass(StatusRecordEntity)
  .index({ groupSlug: 1, projectSlug: 1, checkSlug: 1, time: -1 })
  // MongoDB removes records once they are older than the retention period.
  .index({ time: 1 }, { expireAfterSeconds: getRecordRetentionDays() * 24 * 60 * 60 });
