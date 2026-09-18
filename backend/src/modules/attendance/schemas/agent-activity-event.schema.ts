import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type AgentActivityEventDocument = HydratedDocument<AgentActivityEvent>;

export type AgentActivityEventType =
  'app_foreground' | 'app_background' | 'navigation_started' | 'navigation_returned';

// A small, append-only evidence log — NOT attendance (a clock-in/out
// session), and NOT proof the agent physically travelled anywhere. Just
// what the app itself observed: the WebView came to the foreground/
// background (via the RN shell's AppState bridge — see App/src/screens/
// WebViewShell.tsx), or the agent tapped "Navigate" on an order. This is
// the deterministic evidence AttendanceService's inactivity-reason lookup
// uses instead of ever guessing ("possibly taking a break") — see the
// 2026-09-18 attendance-redesign product brief §10.
@Schema({ timestamps: { createdAt: true, updatedAt: false }, minimize: false })
export class AgentActivityEvent {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true, index: true })
  user: string;

  @Prop({
    enum: ['app_foreground', 'app_background', 'navigation_started', 'navigation_returned'],
    required: true,
  })
  type: AgentActivityEventType;

  @Prop({ required: true })
  at: Date;

  // Only set for navigation_started/navigation_returned.
  @Prop({ type: SchemaTypes.String, ref: 'Order', default: null })
  relatedOrder: string | null;
}

export const AgentActivityEventSchema = SchemaFactory.createForClass(AgentActivityEvent);
