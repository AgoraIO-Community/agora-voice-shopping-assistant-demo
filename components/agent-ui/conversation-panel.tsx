'use client';

import { Fragment, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

import { Bubble, BubbleContent } from '@/components/ui/bubble';
import {
  Message,
  MessageContent,
  MessageHeader,
} from '@/components/ui/message';
import {
  MessageScrollerProvider,
  MessageScroller,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerButton,
  useMessageScroller,
} from '@/components/ui/message-scroller';

import type { VoiceState } from '@/components/status';
import { cn } from '@/lib/utils';

export interface TranscriptMessage {
  id: string;
  role: 'user' | 'agent';
  text: string;
  createdAt?: number;
  streaming?: boolean;
}
export interface ConversationPanelProps {
  id: string;
  name: string;
  messages: TranscriptMessage[];
  pending: boolean;

  voiceState?: VoiceState;
  hidden?: boolean;
  className?: string;
  agentRuns?: {
    id: string;
    afterMessageId?: string;
    content: ReactNode;
  }[];
}
function TranscriptScrollRestoration({
  hidden,
  messages,
  agentRuns,
  following,
  viewport,
  position,
}: {
  hidden?: boolean;
  messages: TranscriptMessage[];
  agentRuns?: ConversationPanelProps['agentRuns'];
  following: RefObject<boolean>;
  viewport: RefObject<HTMLDivElement | null>;
  position: RefObject<number>;
}) {
  const { scrollToEnd } = useMessageScroller();

  useLayoutEffect(() => {
    if (hidden) return;
    if (following.current) scrollToEnd({ behavior: 'auto' });
    else viewport.current?.scrollTo({ top: position.current, behavior: 'auto' });
  }, [hidden, messages, agentRuns, following, viewport, position, scrollToEnd]);

  return null;
}

export function ConversationPanel({
  id,
  name,
  messages,
  pending,
  voiceState = 'ready',
  hidden,
  className,
  agentRuns,
}: ConversationPanelProps) {
  // Layout changes may move scrollTop; only user input should pause following.
  const following = useRef(true);
  const userScrolling = useRef(false);
  const viewport = useRef<HTMLDivElement>(null);
  const position = useRef(0);
  const [autoScroll, setAutoScroll] = useState(true);
  const runsByMessage = new Map<string | undefined, NonNullable<ConversationPanelProps['agentRuns']>>();
  for (const run of agentRuns ?? []) {
    const runs = runsByMessage.get(run.afterMessageId) ?? [];
    runs.push(run);
    runsByMessage.set(run.afterMessageId, runs);
  }
  return (
    <section
      id={id}
      hidden={hidden}
      className={cn('ag-conversation', className)}
      aria-label={`Conversation with ${name}`}
      aria-busy={pending}
      data-voice-state={voiceState}
    >
      <div className="ag-transcript">
        <MessageScrollerProvider autoScroll={!hidden && autoScroll} defaultScrollPosition="start">
          <TranscriptScrollRestoration hidden={hidden} messages={messages} agentRuns={agentRuns} following={following} viewport={viewport} position={position} />
          <MessageScroller>
            <MessageScrollerViewport
              ref={viewport}
              role="log"
              data-following={autoScroll || undefined}
              aria-label={`${name} live transcript`}
              aria-live="polite"
              tabIndex={0}
              onWheelCapture={(event) => {
                userScrolling.current = true;
                if (event.deltaY < 0) { following.current = false; setAutoScroll(false); }
              }}
              onTouchMoveCapture={() => { userScrolling.current = true; }}
              onPointerDownCapture={() => { userScrolling.current = true; }}
              onKeyDownCapture={(event) => {
                if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) {
                  userScrolling.current = true;
                  if (['ArrowUp', 'PageUp', 'Home'].includes(event.key) || (event.key === ' ' && event.shiftKey)) { following.current = false; setAutoScroll(false); }
                }
              }}
              onScroll={(event) => {
                const viewport = event.currentTarget;
                if (!viewport.clientHeight) return;
                const movingDown = viewport.scrollTop > position.current;
                position.current = viewport.scrollTop;
                const atEnd = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <= 8;
                if (atEnd && (following.current || movingDown)) {
                  following.current = true;
                  userScrolling.current = false;
                  setAutoScroll(true);
                } else if (userScrolling.current) {
                  following.current = false;
                  setAutoScroll(false);
                }
              }}
            >
              <MessageScrollerContent>
                {messages.map((message) => (
                  <Fragment key={message.id}>
                    <MessageScrollerItem messageId={message.id}>
                      <Message
                        align={message.role === 'user' ? 'end' : 'start'}
                      >
                        <MessageContent>
                          <MessageHeader>
                            {message.role === 'user' ? 'You' : 'Jamie'}
                            {message.createdAt && (
                              <time
                                className="ml-2 font-normal"
                                dateTime={new Date(
                                  message.createdAt,
                                ).toISOString()}
                              >
                                {new Intl.DateTimeFormat('en', {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                }).format(new Date(message.createdAt))}
                              </time>
                            )}
                            {message.streaming && (
                              <span className="ml-2 font-normal">Live</span>
                            )}
                          </MessageHeader>
                          <Bubble
                            variant={
                              message.role === 'user' ? 'tinted' : 'ghost'
                            }
                            align={message.role === 'user' ? 'end' : 'start'}
                          >
                            <BubbleContent>{message.text}</BubbleContent>
                          </Bubble>
                        </MessageContent>
                      </Message>
                    </MessageScrollerItem>
                    {runsByMessage.get(message.id)?.map(run => (
                      <MessageScrollerItem key={run.id} messageId={run.id}>
                        {run.content}
                      </MessageScrollerItem>
                    ))}
                  </Fragment>
                ))}
                {runsByMessage.get(undefined)?.map(run => (
                  <MessageScrollerItem key={run.id} messageId={run.id}>
                    {run.content}
                  </MessageScrollerItem>
                ))}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <div className="demo-transcript-navigation">
              <MessageScrollerButton behavior="auto" onClick={() => {
                following.current = true;
                userScrolling.current = false;
                setAutoScroll(true);
              }} />
            </div>
          </MessageScroller>
        </MessageScrollerProvider>
      </div>
    </section>
  );
}
