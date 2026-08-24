import 'server-only'

import { ALPHA_ARTIFACT_IDS, isAlphaArtifactId } from '@/lib/alpha'
import { getSupabaseAdminClient, getSupabaseReadClient } from '@/lib/supabase/server'

const ARTIFACT_FIELDS =
  'id,name,quest,image_url,relic_title,display_order' as const
const STORY_FIELDS =
  'id,artifact_id,event,traveler_name,instagram_handle,story,photo_path,next_destination,message_to_future_holders,created_at' as const
const STORY_SUMMARY_FIELDS =
  'id,artifact_id,event,traveler_name,created_at' as const
const ECHO_FIELDS =
  'id,artifact_id,story_id,keeper_story_id,keeper_label,echo,created_at' as const

export class DataAccessError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'DataAccessError'
  }
}

function fail(operation: string, error: unknown): never {
  console.error(`Supabase ${operation} failed`, error)
  throw new DataAccessError(`Unable to ${operation}.`, { cause: error })
}

export async function getArtifacts() {
  const { data, error } = await getSupabaseReadClient()
    .from('artifacts')
    .select(ARTIFACT_FIELDS)
    .order('display_order', { ascending: true })

  if (error) fail('load artifacts', error)
  return data
}

export async function getArtifact(id: string) {
  const { data, error } = await getSupabaseReadClient()
    .from('artifacts')
    .select(ARTIFACT_FIELDS)
    .eq('id', id)
    .maybeSingle()

  if (error) fail('load artifact', error)
  return data
}

export async function getAlphaArtifacts() {
  const { data, error } = await getSupabaseReadClient()
    .from('artifacts')
    .select(ARTIFACT_FIELDS)
    .in('id', [...ALPHA_ARTIFACT_IDS])
    .order('display_order', { ascending: true })

  if (error) fail('load alpha artifacts', error)
  return data
}

export async function getAlphaHomeData() {
  const [artifactsResult, storiesResult] = await Promise.all([
    getSupabaseReadClient()
      .from('artifacts')
      .select(ARTIFACT_FIELDS)
      .in('id', [...ALPHA_ARTIFACT_IDS])
      .order('display_order', { ascending: true }),
    getSupabaseReadClient()
      .from('alpha_stories')
      .select(STORY_SUMMARY_FIELDS)
      .in('artifact_id', [...ALPHA_ARTIFACT_IDS])
      .order('created_at', { ascending: false }),
  ])

  if (artifactsResult.error) fail('load alpha artifacts', artifactsResult.error)
  if (storiesResult.error) {
    fail('load alpha chapter summaries', storiesResult.error)
  }

  return {
    artifacts: artifactsResult.data,
    stories: storiesResult.data,
  }
}

export async function getAlphaArtifact(id: string) {
  if (!isAlphaArtifactId(id)) return null
  return getArtifact(id)
}

export async function getArtifactStories(artifactId: string) {
  const { data, error } = await getSupabaseReadClient()
    .from('stories')
    .select(STORY_FIELDS)
    .eq('artifact_id', artifactId)
    .order('created_at', { ascending: true })

  if (error) fail('load artifact chapters', error)
  return data
}

export async function getAlphaArtifactStories(artifactId: string) {
  const { data, error } = await getSupabaseReadClient()
    .from('alpha_stories')
    .select(STORY_FIELDS)
    .eq('artifact_id', artifactId)
    .order('created_at', { ascending: true })

  if (error) fail('load alpha chapters', error)
  return data
}

export async function getArtifactEchoes(artifactId: string) {
  const { data, error } = await getSupabaseReadClient()
    .from('story_echoes')
    .select(ECHO_FIELDS)
    .eq('artifact_id', artifactId)
    .order('created_at', { ascending: true })

  if (error) fail('load keeper echoes', error)
  return data
}

export async function getAlphaArtifactEchoes(artifactId: string) {
  const { data, error } = await getSupabaseReadClient()
    .from('alpha_story_echoes')
    .select(ECHO_FIELDS)
    .eq('artifact_id', artifactId)
    .order('created_at', { ascending: true })

  if (error) fail('load alpha keeper echoes', error)
  return data
}

export async function getArtifactChapterCount(artifactId: string) {
  const { count, error } = await getSupabaseReadClient()
    .from('stories')
    .select('id', { count: 'exact', head: true })
    .eq('artifact_id', artifactId)

  if (error) fail('count artifact chapters', error)
  return count ?? 0
}

export async function getAlphaArtifactChapterCount(artifactId: string) {
  const { count, error } = await getSupabaseReadClient()
    .from('alpha_stories')
    .select('id', { count: 'exact', head: true })
    .eq('artifact_id', artifactId)

  if (error) fail('count alpha chapters', error)
  return count ?? 0
}

export async function getHomeData() {
  const [artifactsResult, storiesResult] = await Promise.all([
    getSupabaseReadClient()
      .from('artifacts')
      .select(ARTIFACT_FIELDS)
      .order('display_order', { ascending: true }),
    getSupabaseReadClient()
      .from('stories')
      .select(STORY_SUMMARY_FIELDS)
      .order('created_at', { ascending: false }),
  ])

  if (artifactsResult.error) fail('load artifacts', artifactsResult.error)
  if (storiesResult.error) fail('load chapter summaries', storiesResult.error)

  return {
    artifacts: artifactsResult.data,
    stories: storiesResult.data,
  }
}

export type StorySubmission = {
  artifactId: string
  event: string | null
  fingerprint: string
  instagramHandle: string | null
  keeperCodeHash: string
  keeperLabel: string | null
  messageToFutureHolders: string | null
  nextDestination: string | null
  photoPath: string | null
  story: string
  travelerName: string | null
}

export type StorySubmissionResult =
  | 'accepted'
  | 'artifact_not_found'
  | 'rate_limited'

export async function submitStory(
  submission: StorySubmission,
): Promise<StorySubmissionResult> {
  const { data, error } = await getSupabaseAdminClient().rpc('submit_story', {
    p_artifact_id: submission.artifactId,
    p_event: submission.event,
    p_fingerprint: submission.fingerprint,
    p_instagram_handle: submission.instagramHandle,
    p_keeper_code_hash: submission.keeperCodeHash,
    p_keeper_label: submission.keeperLabel,
    p_message_to_future_holders: submission.messageToFutureHolders,
    p_next_destination: submission.nextDestination,
    p_photo_path: submission.photoPath,
    p_story: submission.story,
    p_traveler_name: submission.travelerName,
  })

  if (error) fail('submit chapter', error)

  if (
    data !== 'accepted' &&
    data !== 'artifact_not_found' &&
    data !== 'rate_limited'
  ) {
    fail('submit chapter', new Error(`Unexpected submission result: ${data}`))
  }

  return data
}

export async function submitAlphaStory(
  submission: StorySubmission,
): Promise<StorySubmissionResult> {
  let supabase = getSupabaseReadClient()
  let usingAdminClient = false

  try {
    supabase = getSupabaseAdminClient()
    usingAdminClient = true
  } catch (error) {
    console.error(
      'Supabase alpha admin client is unavailable; trying public alpha RPC',
      error,
    )
  }

  let { data, error } = await supabase.rpc('submit_alpha_story', {
    p_artifact_id: submission.artifactId,
    p_event: submission.event,
    p_fingerprint: submission.fingerprint,
    p_instagram_handle: submission.instagramHandle,
    p_keeper_code_hash: submission.keeperCodeHash,
    p_keeper_label: submission.keeperLabel,
    p_message_to_future_holders: submission.messageToFutureHolders,
    p_next_destination: submission.nextDestination,
    p_photo_path: submission.photoPath,
    p_story: submission.story,
    p_traveler_name: submission.travelerName,
  })

  if (error && usingAdminClient) {
    console.error(
      'Supabase submit alpha chapter admin RPC failed; trying public alpha RPC',
      error,
    )

    const fallback = await getSupabaseReadClient().rpc('submit_alpha_story', {
      p_artifact_id: submission.artifactId,
      p_event: submission.event,
      p_fingerprint: submission.fingerprint,
      p_instagram_handle: submission.instagramHandle,
      p_keeper_code_hash: submission.keeperCodeHash,
      p_keeper_label: submission.keeperLabel,
      p_message_to_future_holders: submission.messageToFutureHolders,
      p_next_destination: submission.nextDestination,
      p_photo_path: submission.photoPath,
      p_story: submission.story,
      p_traveler_name: submission.travelerName,
    })

    data = fallback.data
    error = fallback.error
  }

  if (error) fail('submit alpha chapter', error)

  if (
    data !== 'accepted' &&
    data !== 'artifact_not_found' &&
    data !== 'rate_limited'
  ) {
    fail(
      'submit alpha chapter',
      new Error(`Unexpected alpha submission result: ${data}`),
    )
  }

  return data
}

export type KeeperScope = 'alpha' | 'standard'

export type SmsSubscriptionResult =
  | 'accepted'
  | 'artifact_not_found'
  | 'rate_limited'

export async function upsertSmsSubscription({
  artifactId,
  fingerprint,
  phoneCiphertext,
  phoneHash,
  scope,
  unsubscribeTokenHash,
}: {
  artifactId: string
  fingerprint: string
  phoneCiphertext: string
  phoneHash: string
  scope: KeeperScope
  unsubscribeTokenHash: string
}): Promise<SmsSubscriptionResult> {
  const { data, error } = await getSupabaseAdminClient().rpc(
    'upsert_sms_subscription',
    {
      p_artifact_id: artifactId,
      p_fingerprint: fingerprint,
      p_phone_ciphertext: phoneCiphertext,
      p_phone_hash: phoneHash,
      p_scope: scope,
      p_unsubscribe_token_hash: unsubscribeTokenHash,
    },
  )

  if (error) fail('save SMS subscription', error)

  if (
    data !== 'accepted' &&
    data !== 'artifact_not_found' &&
    data !== 'rate_limited'
  ) {
    fail(
      'save SMS subscription',
      new Error(`Unexpected SMS subscription result: ${data}`),
    )
  }

  return data
}

export async function deactivateSmsSubscription({
  artifactId,
  phoneHash,
  scope,
}: {
  artifactId: string
  phoneHash: string
  scope: KeeperScope
}) {
  const { error } = await getSupabaseAdminClient().rpc(
    'deactivate_sms_subscription',
    {
      p_artifact_id: artifactId,
      p_phone_hash: phoneHash,
      p_scope: scope,
    },
  )

  if (error) fail('deactivate SMS subscription', error)
}

export async function getSmsNotificationRecipients({
  artifactId,
  scope,
}: {
  artifactId: string
  scope: KeeperScope
}) {
  const { data, error } = await getSupabaseAdminClient().rpc(
    'get_sms_notification_recipients',
    {
      p_artifact_id: artifactId,
      p_scope: scope,
    },
  )

  if (error) fail('load SMS notification recipients', error)

  return data.map((recipient) => ({
    phoneCiphertext: recipient.phone_ciphertext,
    subscriptionId: recipient.subscription_id,
  }))
}

export async function recordSmsNotification(subscriptionId: string) {
  const { error } = await getSupabaseAdminClient().rpc(
    'record_sms_notification',
    {
      p_subscription_id: subscriptionId,
    },
  )

  if (error) fail('record SMS notification', error)
}

export async function verifyKeeperCode({
  artifactId,
  codeHash,
  scope,
}: {
  artifactId: string
  codeHash: string
  scope: KeeperScope
}) {
  const { data, error } = await getSupabaseReadClient().rpc(
    'verify_keeper_code',
    {
      p_artifact_id: artifactId,
      p_code_hash: codeHash,
      p_scope: scope,
    },
  )

  if (error) fail('verify keeper code', error)
  return Boolean(data)
}

export type KeeperEchoSubmissionResult =
  | 'accepted'
  | 'invalid_code'
  | 'rate_limited'
  | 'story_not_found'

export async function submitKeeperEcho({
  artifactId,
  codeHash,
  echo,
  fingerprint,
  scope,
  storyId,
}: {
  artifactId: string
  codeHash: string
  echo: string
  fingerprint: string
  scope: KeeperScope
  storyId: string
}): Promise<KeeperEchoSubmissionResult> {
  const { data, error } = await getSupabaseReadClient().rpc(
    'submit_keeper_echo',
    {
      p_artifact_id: artifactId,
      p_code_hash: codeHash,
      p_echo: echo,
      p_fingerprint: fingerprint,
      p_scope: scope,
      p_story_id: storyId,
    },
  )

  if (error) fail('submit keeper echo', error)

  if (
    data !== 'accepted' &&
    data !== 'invalid_code' &&
    data !== 'rate_limited' &&
    data !== 'story_not_found'
  ) {
    fail('submit keeper echo', new Error(`Unexpected echo result: ${data}`))
  }

  return data
}
