import type { ShoppingEvent } from '@/lib/shopping-results';
import type { ToolCallState } from '@/lib/tool-events';
import type { RTMClient } from 'agora-rtm';
import type { ReactNode, RefObject } from 'react';
import type { OpenOptions } from '@/lib/option-mention';
import type { AgentSignalSnapshot } from '@/lib/agent-signal';
import type { InspectionSnapshot } from '@/lib/inspection';

export interface AgoraTokenData {
  token: string;
  uid: string;
  channel: string;
  agentId?: string;
  agentUid?: string;
  startedAt?: number;
}

export interface ClientStartRequest {
  requester_id: string;
  channel_name: string;
}

export interface StopConversationRequest {
  agent_id: string;
}

export interface AgentResponse {
  agent_uid: string;
  agent_id: string;
  create_ts: number;
  state: string;
}

export interface AgoraRenewalTokens {
  rtcToken: string;
  rtmToken: string;
}

export interface ConversationComponentProps {
  openOptions: RefObject<OpenOptions | null>;
  shoppingEvents?: ShoppingEvent[];
  toolCalls?: ToolCallState[];
  onDecisionConfirmed: (requestCallId: string, decision: 'approved' | 'rejected') => void;
  agoraData: AgoraTokenData;
  rtmClient: RTMClient;
  onTokenWillExpire: (uid: string) => Promise<AgoraRenewalTokens>;
  onEndConversation: () => void | Promise<void>;
  ending?: boolean;
  sessionTimeRemaining?: number;
  startupError?: string;
  feedback?: ReactNode;
  onActivityChange?: (snapshot: AgentSignalSnapshot) => void;
  onInspectionChange?: (snapshot: InspectionSnapshot) => void;
}
