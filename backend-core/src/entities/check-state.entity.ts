import { BaseEntity } from '@kominal/common-nestjs';
import { Status } from '@models/status.model';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Model } from 'mongoose';

/** The status recipients were last told about, per check. A mail goes out when the confirmed status leaves it. */
@Schema({ collection: 'checkstates' })
export class CheckStateEntity extends BaseEntity {
  @Prop() public groupSlug: string;
  @Prop() public projectSlug: string;
  @Prop() public checkSlug: string;
  @Prop() public statusCode: number;
  /** Missing on states written before the status was stored; `stateStatus` derives it for those. */
  @Prop({ type: String }) public status?: Status;
}

export type CheckStateModel = Model<CheckStateEntity>;

export const CheckStateSchema = SchemaFactory.createForClass(CheckStateEntity).index({ groupSlug: 1, projectSlug: 1, checkSlug: 1 }, { unique: true });
