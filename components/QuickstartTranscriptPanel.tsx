'use client';

import { ConversationPanel, type TranscriptMessage as PanelMessage } from './agent-ui/conversation-panel';
import type { VoiceState } from './status';
import { getScenarioPresentation } from '@/lib/presentation';
import type { ShoppingEvent } from '@/lib/shopping-results';
import { shoppingTranscriptContent } from './ShoppingResult';
import type { ToolCallState } from '@/lib/tool-events';
import { toolTranscriptContent, type ApprovalHandler } from './ToolActivity';

type TranscriptMessage = {
  turn_id?: string | number;
  uid: number;
  text?: string;
  createdAt?: number;
};
type Props = {
  messageList: TranscriptMessage[];
  currentInProgressMessage: TranscriptMessage | null;
  agentUID: string;
  state?: VoiceState;
  hidden?: boolean;
  shoppingEvents?: ShoppingEvent[];
  toolCalls?: ToolCallState[];
  onApproval?: ApprovalHandler;
};

export function QuickstartTranscriptPanel({
  messageList,
  currentInProgressMessage,
  agentUID,
  state = 'ready',
  hidden,
  shoppingEvents,
  toolCalls = [],
  onApproval,
}: Props) {
  const transcript = currentInProgressMessage ? [...messageList, currentInProgressMessage] : messageList;
  const messages: PanelMessage[] = transcript.map((message) => ({
    id: `${message.uid}-${message.turn_id ?? message.createdAt ?? 'current'}`,
    role: String(message.uid) === agentUID ? 'agent' : 'user',
    text: message.text?.trim() || '…',
    createdAt: message.createdAt,
    streaming: message === currentInProgressMessage,
  }));
  return (
    <ConversationPanel
      id="scenario-transcript"
      name={getScenarioPresentation().name}
      pending={!!currentInProgressMessage}
      voiceState={state}
      hidden={hidden}
      className="demo-conversation"
      messages={messages}
      agentRuns={[...toolTranscriptContent(toolCalls, messages, onApproval), ...shoppingTranscriptContent(messages, shoppingEvents)]}
    />
  );
}
