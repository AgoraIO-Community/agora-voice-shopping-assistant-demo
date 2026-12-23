import { randomInt } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  AgoraClient,
  Agent,
  DeepgramSTT,
  MiniMaxTTS,
  OpenAI,
} from 'agora-agents';
import { ConvoAITokenBuilder } from 'agora-token';
import { ClientStartRequest, AgentResponse } from '@/types/conversation';
import { TOKEN_LIFETIME_SECONDS } from '@/lib/agora';
import { RUNTIME_PROFILE } from '@/lib/runtime-profile';
import { greeting, instructions, storeTools } from '@/lib/northline-agent';
import { cookieName } from '@/lib/northline-store';
import { cartFor } from '@/lib/cart-storage';
import { shoppingToolOrigin, signShoppingTicket } from '@/lib/shopping-tool-delivery';

// The LLM counts individual messages. Fifty user/assistant exchanges use 100.
const LLM_HISTORY_MESSAGES = 100;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export async function POST(request: NextRequest) {
  try {
    // --- 1. Parse request ---

    const body: ClientStartRequest = await request.json();
    const { requester_id, channel_name } = body;

    // Validate required env vars on first request so misconfiguration surfaces
    // with a clear error message rather than a silent failure.
    const appId = requireEnv('NEXT_PUBLIC_AGORA_APP_ID');
    const appCertificate = requireEnv('NEXT_AGORA_APP_CERTIFICATE');

    if (!channel_name || !requester_id) {
      return NextResponse.json(
        { error: 'channel_name and requester_id are required' },
        { status: 400 },
      );
    }

    // --- 2. Build and start the agent ---

    // AgoraClient authenticates API calls to the Agora Conversational AI v3 API
    // (https://agents.api.agora.io by default).
    // RTM user addresses are app-wide, even when the RTC channels are different.
    // Keep agents outside the range used for generated browser UIDs.
    const candidate = randomInt(10_000_000, 0x7fff_ffff);
    const agentUid = String(candidate === Number(requester_id) ? candidate + 1 : candidate);
    const key = request.cookies.get(cookieName)?.value;
    const origin = shoppingToolOrigin();
    if (origin && key) {
      try {
        if (!await cartFor(key)) return NextResponse.json({ error: 'Cart expired. Reload the page.' }, { status: 410 });
      } catch {
        return NextResponse.json({ error: 'Cart storage unavailable. Please retry.' }, { status: 503 });
      }
    }
    const tools = origin && key
      ? storeTools(origin, signShoppingTicket('store', { channel: channel_name, key }, appCertificate))
      : [];
    // One short-lived token signs both the v3 REST request and the agent's
    // RTC + RTM join, so neither outlives TOKEN_LIFETIME_SECONDS.
    const token = ConvoAITokenBuilder.buildToken(
      appId, appCertificate, channel_name, agentUid,
      TOKEN_LIFETIME_SECONDS, TOKEN_LIFETIME_SECONDS,
    );
    const client = new AgoraClient({
      appId,
      appCertificate,
      authToken: token,
    });

    // Pipeline: Deepgram (reseller) STT → OpenAI (reseller) LLM → MiniMax (reseller) TTS.
    // Omit vendor API keys for supported models — AgentKit infers reseller presets on start (see Agora Console / billing).
    const agent = new Agent({
      client,
      instructions: tools.length ? instructions : 'You are Jamie at Northline. Explain briefly that store access is offline. Offer general shopping advice only. Never claim to see the selection, prices or cart.',
      greeting: greeting,
      // VAD controls how the agent detects the start and end of a user's turn.
      turnDetection: {
        speechThreshold: 0.5,
        startOfSpeech: {
          type: 'vad',
          interruptDurationMs: 160, // ms of speech before interruption triggers
          prefixPaddingMs: 300, // audio captured before speech is detected
        },
        endOfSpeech: {
          type: 'vad',
          silenceDurationMs: 480, // ms of silence before turn ends
        },
      },
      // v3 sessions always deliver transcripts, state, metrics and errors over RTM,
      // and enable tools whenever llm.tools is set.
    })
      .withStt(
        new DeepgramSTT({
          model: RUNTIME_PROFILE.recognition.model,
          language: RUNTIME_PROFILE.recognition.language,
        }),
        // BYOK: uncomment the following block and set NEXT_DEEPGRAM_API_KEY
        // new DeepgramSTT({
        //   apiKey: requireEnv('NEXT_DEEPGRAM_API_KEY'),
        //   model: 'nova-3',
        //   language: 'en',
        // }),
      )
      .withLlm(
        new OpenAI({
          model: RUNTIME_PROFILE.reasoning.model,
          failureMessage: 'I couldn’t complete that request. Please try again.',
          maxHistory: LLM_HISTORY_MESSAGES,
          tools,
          params: {
            max_tokens: 1024,
            temperature: 0.2,
            // Agora-managed LLMs accept temperature and top_p with one decimal place.
            top_p: 0.9,
          },
        }),
        // BYOK: uncomment the following block and set NEXT_LLM_API_KEY and NEXT_LLM_URL
        // new OpenAI({
        //   apiKey: requireEnv('NEXT_LLM_API_KEY'),
        //   url: requireEnv('NEXT_LLM_URL'),
        //   model: 'gpt-4o-mini',
        //   failureMessage: 'I couldn’t complete that request. Please try again.',
        //   maxHistory: LLM_HISTORY_MESSAGES,
        //   maxTokens: 1024,
        //   temperature: 0.2,
        //   topP: 0.9,
        // }),
      )
      .withTts(
        new MiniMaxTTS({
          model: RUNTIME_PROFILE.synthesis.model,
          voiceId: RUNTIME_PROFILE.synthesis.voice,
        }),
        // BYOK — ElevenLabs (set NEXT_ELEVENLABS_API_KEY; optional NEXT_ELEVENLABS_VOICE_ID)
        // new (await import('agora-agents')).ElevenLabsTTS({
        //   key: requireEnv('NEXT_ELEVENLABS_API_KEY'),
        //   modelId: 'eleven_flash_v2_5',
        //   voiceId: process.env.NEXT_ELEVENLABS_VOICE_ID ?? 'pNInz6obpgDQGcFmaJgB',
        //   sampleRate: 24000,
        // }),
      );

    // remoteUids restricts the agent to only process audio from this user
    const session = agent.createSession({
      channel: channel_name,
      token,
      agentUid,
      remoteUids: [requester_id],
      idleTimeout: 30,
      maxDuration: TOKEN_LIFETIME_SECONDS, // the agent's token expires with this session
      audioScenario: 'chorus', // web client → ultra-low-latency chorus profile
      debug: false, // enable debug to show restful API calls in the console
    });

    const agentId = await session.start();

    return NextResponse.json({
      agent_id: agentId,
      agent_uid: agentUid,
      create_ts: Math.floor(Date.now() / 1000),
      state: 'RUNNING',
    } as AgentResponse);
  } catch (error) {
    console.error('Error starting conversation:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to start conversation',
      },
      { status: 500 },
    );
  }
}
