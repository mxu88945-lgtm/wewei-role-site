import ErrorBoundary from './ErrorBoundary'
import { fitComposer } from './composerOverflow'
import { ExpandCornersIcon } from './ExpandCornersIcon'
import { useDrawerGlass } from './drawerGlass'
import './drawer-glass.css'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import ApiSettingsPage from './ApiSettingsPage'
import SemanticRecallPage from './SemanticRecallPage'
import { getSemanticState, registerSemanticSources, scheduleSemanticIndex, semanticRecallForConversation } from './semanticRuntime'
import ArchiveHeading from './ArchiveHeading'
import { PuddingCapsule, PuddingLetter } from './PuddingLetter'
import BackupCard from './BackupCard'
import CloudBackupCard from './CloudBackupCard'
import ChatSearchPage from './ChatSearchPage'
import TemporaryPlotPage, { type PlotTemplate } from './TemporaryPlotPage'
import RequestPreviewPage, { type RequestPreview } from './RequestPreviewPage'
import './story-tools.css'
import PresetEditor from './PresetEditor'
import CharacterCardManager from './CharacterCardManager'
import { GreetingPicker, GroupGreetingPicker, ImportPreview, type GroupGreetingChoice } from './ImportFlow'
import MentionPicker from './MentionPicker'
import { loadAvatarThumbnail, needsAvatarThumbnail, prewarmAvatarThumbnails } from './avatarThumbnail'
import MessageContent, { isPendingAssistantText } from './MessageContent'
import PhoneStatusWidget from './PhoneStatusWidget'
import PhoneLockScreen from './PhoneLockScreen'
import PhoneWebSettings from './PhoneWebSettings'
import { TAVILY_KEY_STORAGE, buildSearchQuery, needsWebSearch, tavilySearch } from './phoneWeb'
import { createBlankCharacter, createCharacterMemoryEntry, importCharacterCard, normalizeStoredCharacter, LIBRARY_ROLES, type Character, type LibraryRole } from './characterCard'
import { type MomentSeed } from './Moments'
import { Forum } from './Forum'
import { DAY_DM_KEY, LATE_NIGHT_KEY, PAT_LINE, canDayDm, dayDmReason, nextDayDmState, type DayDmState, applyPatTags, applyRedPacketTags, buildRedPacketNote, createRedPacket, findRedPacket, lateNightKey, parseRedPacketLine, parseTransferLine, transferText, TRANSFER_NOTE, readRedPackets, redPacketOrdinal, redPacketText, userPatText, withdrawRedPacket, writeRedPackets, type RedPacketLineInfo } from './phoneFun'
import { RedPacketCard, RedPacketDetail, RedPacketSendSheet, TransferCard, TransferSheet } from './RedPacket'
import { TakeoutCard, TakeoutPin, TakeoutSheet, type TakeoutSendInput } from './PhoneTakeout'
import { PollCard, PollSheet } from './PhonePoll'
import { buildPollPrompt, castPollVote, createPoll, parsePollVote, pollUserText, type PhonePoll } from './phonePoll'
import { applyGameInviteTag, buildGameInviteNote, GAME_INVITE_LABEL, inviteLineup, recentGameInvite, type GameInvite } from './phoneGameInvite'
import { applyTakeoutTag, buildTakeoutDeliveredNote, buildTakeoutNote, chargeTakeout, createTakeout, nextTakeoutChangeAt, pendingDeliveredToMe, readTakeoutNotified, TAKEOUT_NOTIFIED_KEY, TAKEOUT_THANKS, TAKEOUT_USER_LINE, takeoutDeliveryAlerts, takeoutNoticeAnchors, takeoutPinEntries, takeoutPinText, takeoutStageNotices, userTakeoutText, type TakeoutOrder } from './phoneTakeout'
import { messageTime, phoneTimeLabel, showPhoneTimeDivider } from './phoneTime'
import { latestMessageId, phoneUnreadCount, unreadLabel } from './phoneUnread'
import { forumAltChoices, buildForumLiveNote, forumFreshThreadIds, forumMemoryChunks, forumNoticeTargets, forumPostNoticeText, renderForumRecall, FORUM_MEMORY_NAMESPACE } from './forumSync'
import { FORUM_USER, findForumThread, forumShareText, threadsFromMoments, type ForumThread } from './forum'
import PhoneAutoSettingsCard from './PhoneAutoSettings'
import PhonePointsCard from './PhonePointsCard'
import { fixStageMentions, phoneStageNameNote } from './phoneStageName'
import { addWishPoolLine, grantedWishLine, takeWishPoolTags, wishPoolNote } from './wishPool'
import { applyPardons, applyShopTags, buildShopNote, readShop, spendLockTicket, takePriority, writeShop } from './phoneShop'
import PhoneShop from './PhoneShop'
import PhoneGifts, { PhoneGiftCard } from './PhoneGifts'
import { addPhoneGift, parsePhoneGiftLine, buildPhoneGiftMemoryNote, phoneGiftMessage, phoneGiftReactionPrompt, readPhoneGifts, setPhoneGiftReaction, writePhoneGifts, type PhoneGiftItem } from './phoneGifts'
import PhoneGames, { PhoneGameCard } from './PhoneGames'
import { buildOffstageStoryNote, lastUserTime, personaVisitNote, phoneAwayNotice } from './phoneAway'
import { PhoneBigTwoBanner, PhoneBigTwoSetup, PhoneBigTwoTable } from './PhoneBigTwo'
import { PhoneUndercoverBanner, PhoneUndercoverSetup, PhoneUndercoverTable } from './PhoneUndercover'
import { addClue as addUndercoverClue, buildUndercoverNote, buildUndercoverVotePrompt, castVote as castUndercoverVote, dealUndercover, describingSeat, hasVoted as undercoverHasVoted, parseVote as parseUndercoverVote, randomVote as randomUndercoverVote, readUndercover, undercoverNoteLive, undercoverScores, undercoverSpeakers, undercoverTexts, undercoverVoters, userSeatOf as undercoverUserSeat, voteCandidates as undercoverCandidates, type UndercoverMoment, type UndercoverState } from './undercover'
import { applyPass as applyBigTwoPass, applyPlay as applyBigTwoPlay, bigTwoMoment, bigTwoNoteLive, bigTwoSpeakers, bigTwoTexts, botMove as bigTwoBotMove, buildBigTwoNote, checkPass as checkBigTwoPass, checkPlay as checkBigTwoPlay, dealBigTwo, readBigTwo, type BigTwoMoment, type BigTwoState, bigTwoSettleScores, bigTwoSetPenalty, bigTwoChoose, bigTwoReady, randomBigTwoPenalty, type BigTwoChoice } from './bigTwo'
import { buildPhoneGameNote, isPhoneGameLive, nextPhoneGame, phoneGameSpeakers, phoneGameText, type GamePlayer, type PhoneGameKind, type PhoneGameRound, type TruthMode } from './phoneGames'
import { collageAvatar, phoneAvatarSignature, squareAvatarFromFile } from './groupAvatar'
import { PHONE_POINTS_EVENT, addPoints, applyMessagePoints, buildPointsNote, checkedInToday, readPoints, writePoints } from './phonePoints'
import { FORUM_UPDATED_EVENT, dueRunAt, forumAutoTick, forumWelcomeThread, isQuietHour, pickAutoGroup, readPhoneAuto, writePhoneAuto } from './phoneAuto'
import type { Moment } from './moments'
import { USER_AUTHOR, communityMemberIds, excerptFromMessage } from './moments'
import { collectPhoneCameos } from './phoneCameo'
import { type PhoneArchiveSource, recentlyMentionedIds, slimPhoneGroupBackground, phoneBoundIds, PHONE_MAX_BINDINGS, buildBackstageNote, buildDmGroupPeek, buildGroupDmPeek, parsePhoneForumShare, stripPhoneForumShareTag, phoneDeliveryInstruction, phoneDmRules, phonePromptHistory, PHONE_COMPLETION_TIMEOUT_MS } from './phoneGroup'
import { PhoneChatInfo, type PhoneInfoModels } from './PhoneChatInfo'
import { PhonePeek, type PeekPhase } from './PhonePeek'
import { buildPhonePeekMessages, clearPeekPending, parsePhonePeek, peekChannelKey, peekFailText, phonePeekAwareNote, readPeekStore, setPeekEntry, writePeekStore } from './phonePeek'
import { clearPhoneUniformModel, phoneModelRows, phoneUniformState, setPhoneMemberModel, setPhoneUniformModel } from './phoneChatModel'
import { AVATAR_PRESS_MS, PHONE_BURST_STUCK_MS, PHONE_GROUP_CEILING, PHONE_GROUP_DECLINES_TO_END, appendMention, isPhoneGroupSkip, isPhoneMentionOnly, normalizeMentionText, parsePhoneUserMentions, phoneMentionRetryNudge, phoneMustReplyNudge, phoneSummonNudge, phoneBurstWait, phoneTurnNudge, phoneUnanswered, phoneReplyGap, pickNextPhoneSpeaker, planPhoneGroupTurn, stripPhoneSkipTag, type PhoneTurnPlan } from './phoneGroupTurn'
import { dropPhoneFailNotices, isPhoneFailNotice, looksLikeImageReject, phoneRetryCallers, phoneRoundFailText, phoneSilentReason, phoneTurnNeedsRetryNotice, shortFailReason, worthRetryWithoutImages } from './phoneFailReason'
import { careTopicsUsedSince, dedupePhoneCare, isCareComplaint, phoneCareNudge } from './phoneCare'
import { splitPhoneBubbles } from './phoneBubbles'
import { PHONE_WALL_GREY, clampDim, loadPhoneWallpapers, looksLikeWallImage, phoneWallAsChatWallpaper, phoneWallFromFile, resolvePhoneWall, savePhoneWallpapers, setPhoneWall, type PhoneWall, type PhoneWallpapers, type PhoneWallScope } from './phoneWallpaper'
import { PhoneWallpaperPage } from './PhoneWallpaperPage'
import { extractInnerVoice, stripInnerVoice, withInnerVoice } from './phoneInnerVoice'
import { PhoneMessageMenu, PhoneVoiceCard, PhoneMuteSheet, PhoneKickSheet, PhoneKickApplyRow, ReactionPicker, ReactionBadges } from './PhoneWechat'
import { applyModelReaction, carryReactions, latestUserMessageId, reactionModelNote, stripReactionForStreaming, stripReactionTag, takeReactionTag, toggleReaction } from './messageReactions'
import { PHONE_KICK_WAKE_MS, buildKickWakeMessages, createPhoneHeld, dueKickWakes, heldIds, isPhoneHeld, kickCardState, parseKickWakeReply, phoneKickApplyMessage, phoneKickMessage, removeMember, restoreMember, unpostedApplies, type PhoneHoldMap } from './phoneKick'
import { buildPhoneWishBoardNote, buildPhoneWishNote, buildPhoneWishRecheckMessages, hasNewPhoneWishes, mergePhoneWishRecheck, parsePhoneWishRecheck, phoneWishRecheckToast, readPhoneWishes, removePhoneWish, resolvePhoneWishes, selectPhoneWishRecheckLines, setPhoneWishStatus, stripPhoneWishTags, takePhoneWishTags, type PhoneWish, type PhoneWishStatus } from './phoneWish'
import { DANMAKU_MAX_ITEMS, DANMAKU_NOTE_MS, DANMAKU_DETAIL_MS, danmakuFailReason, danmakuWaitMs, applyTheaterScene, buildStagePassages, stageOpeningScene, stripTheaterSceneTag, type TheaterScene, fillTheaterSceneGuess, isStageFailedReply, setTheaterSceneManual, parseTheaterScene, readPhoneTheaterLog, theaterCardLabel, type StageItem, type PhoneTheater, type PhoneTheaterRecord, buildDanmakuMessages, buildPhoneTheaterAfterNote, buildPhoneTheaterBlock, createPhoneTheater, danmakuEnabled, endPhoneTheater, phoneTheaterNudge, theaterAllows, parseDanmaku, phoneTheaterFinalGuard, phoneTheaterMessage, readPhoneTheater, shouldRequestDanmaku, theaterAudience, theaterDraftFromWish, theaterOfMessage, type PhoneDanmaku, addTheaterCast, removeTheaterCast, phoneTheaterCastMessage, theaterJustJoined, theaterAddCandidates } from './phoneTheater'
import { PhoneDanmakuLayer, PhoneTheaterBanner, PhoneTheaterSheet, PhoneTheaterStage, type DanmakuItem } from './PhoneTheater'
import { oneTap } from './oneTap'
import { buildPhoneAdminNote, stripPhoneAdminTags, phoneAdminIds, phoneAdminMessage, resolvePhoneAdminAction, takePhoneAdminTag, type PhoneAdminAction } from './phoneAdmin'
import { applyPhoneRecall, canRecallPhoneMessage, carryPhoneRecalls, phoneRecallEditableText, sweepRecalledRedPackets, PHONE_RECALL_NOTICE } from './phoneRecall'
import { PHONE_MUTE_DURATIONS, isPhoneMuted, mergeMuteLines, createPhoneMute, mutedIds, nextMuteExpiry, phoneMuteMessage, phoneMuteRemaining, sweepPhoneMutes, type PhoneMuteMap } from './phoneMute'
import { PhoneStickerPanel, PhoneStickerView } from './PhoneStickerPanel'
import { extractInlineAnims, peekStickerAnim, putStickerAnims, saveStickerAnim } from './stickerAnims'
import { NOTO_ANIM_RECENT, PASTE_ANIM_MAX_BYTES, PASTE_STILL_SIDE, STICKER_NAME_MAX, isMaybeAnimated, loadPhoneStickers, looksLikeImage, phoneStickerNote, pickSticker, readDataUrl, savePhoneStickers, shrinkSticker, splitStickerSegments, stickerFromFile, stickerPreviewText, stickerToken, type MessageSticker, type PhoneStickerItem, PHONE_NOTO, collectedSticker, imageFilesFromTransfer, pastedImageSources, stickerToCollect } from './phoneStickers'
import { usePhoneLongPress, type PhoneMenuAnchor } from './usePhoneLongPress'
import { NOTICE_DURATIONS, activeNotice, noticeRemaining, buildNoticeNote, findAtMentionIds, queueSummons, parsePhoneQuit, parsePhoneKick, parsePhoneVote, kickPassed, findNamedParticipantIds, cleanPhoneOutput, phoneGroupDisplayTitle, phoneStreamPreview, containsPhoneReasoning, phoneFinalGuard, buildPhoneArchive, buildPhoneGroupBackground, phoneBindingCandidates, buildPhoneRealWorldNote, parsePhoneLockCommand, buildPhoneLockBreachNote, type PhoneLockState, type PhoneLockBreach, phoneCharacter, phoneModeRules, stripPhoneQuitTag, stripPhoneKickTag, computeStoryUpdates, resetStorySeenForBindingChanges, storyUpdateNotice, buildStoryUpdateNote } from './phoneGroup'
import { assignChatGroup, chatGroupNames, groupConversations, setChatGroupMembers } from './chatGroups'
import { assignLibraryGroup, libraryPlacementDraft, preserveLibraryPlacement, autoOrganizeLibraryCharacters, setLibraryGroupMembers, effectiveLibraryRole, groupLibraryCharacters, LIBRARY_ROLE_LABELS, libraryGroupNames } from './characterLibraryGroups'
import { activeCharacterMemory, characterMemoryEntryFromConversation, characterMemoryExtractionPrompt, characterMemorySummaryProtocol, parseCharacterMemoryCandidates, splitCharacterMemorySummary } from './characterMemory'
import { applyMemoryTableOps, memoryTableArchiveChunks, memoryTableRowCount, memoryTablesActive, memoryTablesForModel, memoryTablesGroupProtocol, memoryTablesKind, memoryTablesNamespace, memoryTablesPhoneBlock, memoryTablesPhoneProtocol, memoryTablesStoryBlock, normalizeMemoryTables, parseMemoryTableOps, renderMemoryTableRecall, rollbackMemoryTables, splitMemoryTableOps, withMemoryTableSnapshot, withTailSystem, MEMORY_TABLES_PROTOCOL, type MemoryTables } from './memoryTables'
import MemoryTablesPage from './MemoryTablesPage'
import { buildAvatarLooksNote, readAvatarLooks, refreshAvatarLooks, type AvatarPerson } from './avatarLooks'
import { ChatApiError, completeChat, completeChatWithTools, testApiConnection, type ApiConfig, type CompletionActivity, type CompletionOptions } from './chatApi'
import { callTool, fetchToolDefinitions, readToolServiceConfig, wantsRoleTools, saveToolServiceConfig, DEFAULT_TOOL_SERVICE_URL, type ToolServiceConfig } from './toolService'
import { buildChatPrompt, coreMemoryChunks, storyHistoryWindow, storyLoreChunks } from './promptBuilder'
import { PhoneSchedule, applyScheduleEdit, beijingDate, fallbackSchedule, findSchedule, getOrCreateSchedule, readSchedules, scheduleContextWithEditHint, scheduleContextLine, stripScheduleTags, writeSchedules, type DaySchedule } from './phoneSchedule'
import { EVICTED_POOL_MAX } from './evictedRecall'
import { HISTORY_TOKEN_BUDGET } from './historyWindow'
import { currentImageTurn, extractImageMemo, withImageMemo } from './imageMemo'
import { foldPromptForRelay } from './promptTail'
import { withPromptCache } from './promptCache'
import { recordPromptUsage } from './promptUsage'
import { CHAT_IMAGE_LIMIT, CHAT_VIDEO_MAX_FRAMES, prepareChatImage, prepareChatVideo, type ChatImage } from './chatImages'
import { ensurePlotImageTags, mergePlotImages, usedPlotImages } from './plotImages'
import { captureTemporaryPlot, withoutUsedPlotImages, consumeTemporaryPlot, withAssistantRetryInstruction, withFinalTemporaryPlotInstruction } from './temporaryPlot'
import { reviewTemporaryPlotReply } from './temporaryPlotReview'
import { resolveChatScrollTarget, resolveRelayoutScrollTop, type ChatScrollSnapshot } from './chatScroll'
import { saveMemoryChannelName } from './memoryChannelNames'
import { createApiChannel, isApiChannelComplete, normalizeApiChannels, resolveApiChannel, withApiModel, type ApiChannel } from './apiChannels'
import { enabledPresetText, normalizePresetSections } from './presetConfig'
import { durableGet, durableSet, durableSetIfChanged, markDurableClean } from './persistentStore'
import { completeStatusBlock, containsHiddenReasoning, hasCompleteRoleplayBody, hasGroupIdentityLeak, normalizeDirectorStatusOutput, placeStatusBlock, statusPlacementFromRules, sanitizeAssistantOutput, stripLeadingSpeakerLabels, stripStatusBlocksForStreaming } from './outputSanitizer'
import { hasCompleteCoreMemoryPayload, isMemoryScanCurrent, planMemoryScan } from './memoryScan'
import { archivedMemoriesForConversation, memoriesForConversation, replaceConversationMemories, restoreMemoryToRevision } from './memoryEngine'
import { stripSummaryCovered } from './memoryDedupe'
import { findMentionedParticipantIds, isRoleplayPauseCommand, mentionsEveryone, selectGroupSpeakerIds, stripParticipantMentions, type GroupReplyMode } from './groupReplyRouting'
import Pet from './Pet'
import PetCritter, { PET_CHOICES, type PetVariant } from './PetCritter'
import DirectorTemplateEditor from './DirectorTemplateEditor'
import { recoverConversationDirector } from './directorRecovery'
import { buildSharedTheaterBackground, createDirectorCharacter, createDirectorTemplateConfig, saveDirectorLibraryCard, instantiateLibraryDirector, DIRECTOR_OUTPUT_GUARD, directorRuntimeBoundary, type DirectorTemplateConfig } from './directorTemplate'
import CharacterWorkshop from './CharacterWorkshop'
import { recoverGreetingsFromConversations } from './greetingRecovery'
import StoryProjectManager from './StoryProjectManager'
import PersonaWindowPage from './PersonaWindowPage'
import { getPersonaState, hydratePersonaStore, isPersonaStoreHydrated, setPersonaState, subscribePersonaStore, usePersonaAppearanceScope } from './personaWindowStore'
import { CHAT_FONT_MAX, CHAT_FONT_MIN, CHAT_FONT_STEP, formatChatFontSize, normalizeChatFontSize, personaWallpaper, personaWallpaperKey, resolvePersonaAppearance } from './personaAppearance'
import { startPersonaTaskClock, type PersonaTaskDue } from './personaTaskClock'
import { pushAppUrl, pushDeviceId, pushOn, startPersonaPush } from './personaPush'
import { buildWakePackage, getStoryWakeSnapshot, pullRoleWakeInbox, readRoleWakeConfig, roleWakeRecentSummary, setStoryWakeSnapshot, syncRoleWake, writeRoleWakeConfig, type RoleWakeConfig } from './roleWake'
import { buildPersonaWindowNoteForPhone, characterAliasIds, PERSONA_WINDOWS_KEY, personaWindowForBackstage, switchPersona, switchPersonaThread } from './personaWindow'
import { normalizeStoryProjects, type StoryProject } from './storyProject'
import { buildStoryProjectPrompt, selectConversationStoryProject } from './storyProjectPrompt'
import { buildAutomaticContinuityInput, captureAssistantMessageIds, hasUnprocessedAssistantMessages, mergeAutomaticContinuity, parseAutomaticContinuityResponse } from './storyContinuity'
import { buildReplyHelperCardBrief, buildReplyHelperMessages, cleanReplyHelperDraft, REPLY_HELPER_CARD_BUDGET, REPLY_HELPER_MAX_TOKENS } from './replyHelper'
import { EVICTION_COMPRESSION_TRIGGER, PHONE_COMPRESSION_KEEP_RECENT, PHONE_COMPRESSION_TRIGGER, planEvictionCompression, canApplyContextCompression, planAutoContextCompression, planContextCompression, shouldStartAutoCompression, uncompressedMessages, type ContextCompressionPlan } from './contextCompression'
import { buildMessageQuote, expandQuoteForPrompt, prioritizeAddressed, quotedParticipantIds, type MessageQuote } from './quoteReply'
import { acceptSensorBundle, DEFAULT_SENSE_SETTINGS, PERSONA_SENSE_EVENT, labelForEvent, sensorEventPrompt, SenseInteractionRuntime, stripSenseNotice, type SenseSettings, type SensorEventBundle } from './senseInteraction'
import { chatWindowAnchorIncluding, earlierChatMessageCount, earlierChatWindowAnchor, resolveChatWindowStart, trimmedChatWindowAnchor } from './chatWindow'
import { findLatestActorContinuityAnchor, findLatestSceneContinuityAnchor } from './actorContinuity'
import ReplyHelperSettingsPage from './ReplyHelperSettingsPage'
import StoryScriptsPage from './StoryScriptsPage'
import WallpaperSettings, { WallpaperLayers } from './WallpaperSettings'
import { migrateLegacyWallpaper, migrateThemeWallpapers, themeWallpaperKey, themeWallpaperWithFallback, normalizeWallpaper, normalizeWallpapers, readWallpaperImage, sampleImageTopColor, isLightWallpaper, WALLPAPERS_KEY, WallpaperUploadTickets, wallpaperImage, wallpaperScopeKey, wallpaperTopColor, type ChatWallpaper, type ChatWallpapers } from './chatWallpaper'
import { buildStoryVariablesPrompt, runStoryScript } from './storyScripts'
import { addConversationParticipant, createFreshConversationFrom, removeConversationParticipant, removeConversationParticipants, restartConversationInPlace, type Conversation, type ConversationContextSnapshot, type Message } from './conversationLifecycle'
import { healOrphanCharacterData, relinkStoryProjects, remapCharacterIdInConversation } from './characterRemap'
import { createConversationTrashEntry, restoreConversationTrashEntry, type ConversationTrashEntry } from './conversationTrash'
import { appendReplyAlternative, captureConversationContext, contextAtMessage, forkConversationAtMessage, projectContextFromSnapshot, replyAlternatives, restoreConversationContext, selectReplyAlternative, storeContextSnapshot } from './conversationBranches'
import { memoriesForConversationCharacter, mergeConversationCharacterMemories, migrateCardMemoriesToConversations, setConversationCharacterMemories } from './conversationCharacterMemory'
import { parseConversationTxt } from './conversationTxt'
import { isFailedTransportAssistantMessage, modelVisibleMessageText, stripUiOnlyStatusBlocks } from './modelContext'
import { countConversationStats } from './conversationStats'
import { enforceRelationshipStageFloor, extractRelationshipStage, highestRelationshipStage, relationshipStageLockInstruction, repairRelationshipStageHistory, type RelationshipStage } from './relationshipStage'
import { buildStatusFallback, getStatusProtocol, latestStatusContent } from './statusProtocol'
import { dismissComposerKeyboard } from './composerKeyboard'
import { createKeyboardScrollPin, VIEWPORT_CHANGE_EVENT, VIEWPORT_WILL_CHANGE_EVENT } from './keyboardScrollPin'
import { composerTailHeight } from './chatViewport'
import { addBackstageNote, appendBackstageCharacterReply, BACKSTAGE_REPLY_IMAGE_LIMIT, backstageNoteAwaitsCharacter, backstageReplyFrom, buildBackstageChatMessages, buildBackstageDmMemory, buildBackstagePrompt, cleanBackstageChatReply, splitBackstageActions, stripBackstageEcho, deleteBackstageNote, normalizeBackstageNotebook, extractBackstageNote, replyToBackstageNote, stripBackstageForStreaming, toggleBackstageWriter, unreadBackstageCount, type BackstageNote } from './backstageNotes'
import { applyChannelCorrection, buildPersonaChannelDigest, collectPersonaChannelEntries, pendingChannelStale } from './personaChannel'
import { buildMemoryHealthInput } from './memoryHealth'
import { beginMemoryEdit, restoreMemoryVersion, type MemoryVersion } from './memoryVersions'
import { MemoryHealthCard, type MemoryCleanupControls } from './MemoryHealthCard'
import { dedupeLongMemoryMap, dedupePersonaMemories, mergeLongMemoryLists, orphanMemoryKeys } from './memoryCleanup'
import type { PersonaMemoryEntry } from './personaWindow'
import { PersonaChannelStaleCard } from './PersonaChannelStaleCard'
import { readPhoneDiary } from './phoneDiary'
import MusicPlayer from './MusicPlayer'
import { FilmGalleryManager } from './FilmGallery'
import { useMusicStore, currentMusicNote } from './musicStore'
import { FILM_CARD_REMINDER, filmCardInstruction, stripFilmBlocks } from './filmBlock'
import { autoPlayFilmSong } from './filmAutoplay'
import { STATUS_THEMES, normalizeStatusTheme, type StatusThemeId } from './koiStatus'
import { useMessageEditorHeight } from './useMessageEditorHeight'
import { buildMusicNote } from './lyrics'
import { isChatScoped, legacyDefaultThemeId, pickGlobalIdentity, pickIdentity, pickThemeId, repairLeakedGlobalPersona } from './chatScope'
import { readPhoneIdentity, resolvePhoneIdentity, writePhoneIdentity, type PhoneIdentity } from './phoneIdentity'
import PhoneIdentitySettings from './PhoneIdentitySettings'
import { MemberApiBinding } from './MemberApiBinding'
import RuntimeDiagnosticsCard from './RuntimeDiagnosticsCard'
import { draftScopeKey, useScopedDraft } from './draftStore'
import { APP_VERSION, SERVICE_WORKER_VERSION } from './runtimeDiagnostics'
import { noteStage, safeUpdate } from './safeMode'
import { estimateDataBytesAsync, formatBytes } from './dataSize'
import { useFrostBackdrop, type FrostSource } from './frostBackdrop'
import { buildPlotImagePrompt, generatePlotImage, readPlotImageGenerationConfig, readTodayGeneratedPlotImageCount, savePlotImageGenerationConfig, type PlotImageGenerationConfig } from './plotImageGeneration'
import { joinDictation, usePhoneDictation } from './usePhoneDictation'
import { addGroupCameos, anyCameoOf, canHostGroupCameos, dismissGroupCameo, groupCameoActive, groupCameoOf, groupCameoWorldCard, groupOriginalMemberIds, presentGroupCameos, removeGroupCameo } from './storyCameo'
import { addCameos, cameoActive, cameoAuthorId, cameoCharacterCard, cameoMemoryExtractionPrompt, cameoOf, cameoOtherLabel, canHostCameos, dismissCameo, followUpCameos, parseCameoMemories, pendingCameoMessages, planCameoTurn, presentCameos, removeCameo, stripCameoMentions, updateCameo, STORY_CAMEO_MEMORY_EVERY, type CameoTurnStep } from './storyCameo'
import { cameoRequestParts, workshopReferenceMemory, type CameoMemorySources } from './storyCameoMemory'
import { isGroupSkip } from './personaGroup'
import StoryCameoPage from './StoryCameoPage'
import { RELAY_DEFAULT_MAX, RELAY_MAX_LIMIT, RELAY_MIN, clampRelayMax, judgeNextSpeaker, readRelaySettings, relayHistoryFrom } from './phoneRelayJudge'
import { buildPhoneAltsNote, currentPhoneAlt, lastUserAuthor, phoneAltMessageFields, phoneAltNamesOf, phoneCardSender, phoneAltOf, phoneAltPromptText, phoneAuthorName, readPhoneAlts, removePhoneAlt, savePhoneAlt, type PhoneAlt } from './phoneAlts'
import { PhoneAltFloat, PhoneAltSection } from './PhoneAlts'
import { readRelayConfig, recoverRelayPending, startRelay, writeRelayConfig, type RelayConfig } from './relayService'

/** v205：手记页的（…）小动作用正文旁白色（.message-narration 读 --chat-narration-color）。 */
const renderBackstageText = (text: string) => splitBackstageActions(text).map((part, index) => part.action ? <span className="message-narration" key={index}>{part.text}</span> : part.text)

type Page = 'home' | 'story-cameo' | 'persona-window' | 'workshop-copilot' | 'phone' | 'story-projects' | 'characters' | 'create' | 'character-workshop' | 'group-create' | 'director-template' | 'group-greeting-picker' | 'import-preview' | 'character-detail' | 'card-data' | 'card-worldbook' | 'card-regex' | 'card-memory' | 'greeting-picker' | 'chat' | 'more' | 'api' | 'reply-helper-api' | 'semantic-recall' | 'model' | 'settings' | 'help' | 'trash' | 'appearance' | 'font' | 'display-reply' | 'identity' | 'worldbook' | 'theater-world' | 'temporary-plot' | 'story-scripts' | 'chat-search' | 'request-preview' | 'preset' | 'memory' | 'memory-api' | 'memory-list' | 'memory-tables' | 'backstage-notes'
type MessageEditor = { mode: 'assistant' | 'resend'; messageId: number; text: string }
type AssistantRequestOptions = { /** 语义召回块（只来自本对话；关闭时不传） */ semanticRecall?: string; /** v252：语义原始分（滑出窗口原文 / 核心记忆较早条目的混合召回）。 */ semanticScores?: { messages: ReadonlyMap<number, number>; core: ReadonlyMap<string, number> }; continueWithoutUser?: boolean; phoneNudge?: string; explicitlyMentioned?: boolean; replacement?: Message; rollbackConversation?: Conversation; contextOverride?: ConversationContextSnapshot; sensorPrompt?: string; /** v432：这次是客串者开口，能不能只回 [不接话]。 */ cameoAllowSkip?: boolean; /** v502 这次不把她刚发的图 / 表情静图发给模型（渠道不收图时的第二次）。 */ noLiveImages?: boolean; /** v503 她刚说了话、这是这一轮第一个开口的：不许 [不接话]（回了就再请一次，还不说就当失败）。 */ mustReply?: boolean }
type Drawer = 'left' | 'right'
type HistoryEntry = { page: Page; reopenDrawer?: Drawer }
type LegacySessionMap = Record<string, Message[]>
type MemoryEntry = { id: string; createdAt: number; title: string; content: string; sourceCount: number; pinned?: boolean; consolidated?: boolean; historyRevision?: number; restoredFromId?: string; history?: MemoryVersion[] }
type MemoryConfig = {
  api: ApiConfig
  useGlobalApi?: boolean
  autoEvery: number
  autoCharacterMemory?: boolean
  maxEntries: number
  summaryPrompt: string
  injectPosition: string
  injectPrompt: string
  lastSummarizedCount: number
}
type MemoryConfigMap = Record<string, MemoryConfig>
type MemoryEntryMap = Record<string, MemoryEntry[]>
type MemoryCleanupSnapshot = { at: number; kind: 'duplicate' | 'orphan'; count: number; memoryEntries: MemoryEntryMap; personaMemories: Record<string, PersonaMemoryEntry[]> }
const MEMORY_CLEANUP_SNAPSHOT_KEY = 'weijing.memoryCleanupSnapshot'
type UserIdentity = { id: string; name: string; description: string; avatar?: string }
type ChatThemeMode = 'mist' | 'pearl' | 'sage' | 'pudding' | 'strawberry' | 'blueberry' | 'liquid' | 'paper' | 'scrapbook' | 'academy' | 'vinyl' | 'mobile' | 'letter' | 'mistnote' | 'nightglow' | 'warmtea' | 'greynote' | 'frostnote' | 'ember' | 'rosearcana' | 'creamink' | 'shanhe'
type ChatThemePreset = { id: string; name: string; mode: ChatThemeMode; baseColor: string; textColor: string; narrationColor: string; quoteColor: string; frost: number; custom?: boolean }

const demoCharacter: Character = {
  id: 'huo-jin', name: '霍烬', tagline: '沉稳克制的守护者',
  description: 'A 国旧世家出身，寡言、冷静，习惯把所有风浪挡在身后。不会替你决定，但会一直站在你能看见的地方。',
  personality: '', scenario: '', greeting: '夜里风大。过来，站我这边。', alternateGreetings: [], mesExample: '', creatorNotes: '', systemPrompt: '', postHistoryInstructions: '',
  tags: ['慢热', '沉稳', '守护', '剧情向'], creator: '', characterVersion: '', regexScripts: [],
}

function apiRequestContext(channel: ApiChannel) {
  let host = channel.baseUrl.trim()
  try { host = new URL(channel.baseUrl).host } catch {
    // Keep the user-entered host when the URL itself is malformed.
  }
  return `${channel.name || '未命名渠道'} · ${host || '未知地址'} · ${channel.modelName || '未填写模型'}`
}

const legacyMemoryPrompt = `【暂停剧情扮演】请根据前文内容，对上次总结之后的剧情进行总结。生成一个详细的总结集合，涵盖所有主要事件、观点、关系变化与关键信息。总结需逻辑清晰，按时间顺序组织，每件事以独立条目呈现，并尽量标注具体时间点。若时间信息不明确，请根据上下文合理推测并注明。重点保留人物关系、承诺、冲突、情绪转折、世界设定与未完成事项，避免遗漏。`
const previousMemoryPrompt = `【长期记忆整理｜不要继续角色扮演】
你只整理“本次新增对话”，输出可供后续剧情检索的长期记忆，不续写剧情，不复述提示词。
要求：
1. 只记录实际发生或明确说出的事实，不把猜测写成事实；时间不明时写“时间未明确”，禁止擅自编造日期。
2. 按发生顺序整理，优先保留事件、地点、人物关系变化、承诺、冲突、情绪转折、重要物品、世界设定与未完成事项。
3. 区分角色与用户各自的言行，禁止把角色行为记到用户身上。
4. “已有长期记忆”仅用于查重；不要复制或改写已保存内容，只补充新增信息或明确发生的变化。
5. 删除寒暄、重复描述、文风修辞、状态栏格式要求及与长期剧情无关的细节。
输出格式：
【时间线】
- 时间/阶段｜地点｜事件与结果
【关系与状态变化】
- 人物｜变化｜原因
【未完成事项】
- 事项｜当前进度
没有内容的栏目写“无”，不要输出其他说明。`
const legacyStructuredMemoryPrompt = `【长期记忆提取器｜禁止续写剧情】
你会收到“已有长期记忆（仅供查重）”和“本次新增对话（唯一总结范围）”。只从本次新增对话提取后续剧情真正需要记住的新事实；已有记忆不得重复改写，除非本次对话明确更新、纠正或推翻了旧状态。

提取规则：
1. 只记录明确发生、明确说出或文本明确展示的事实。不得推测幕后事件、动机、日期、关系或结局；时间不明写“时间未明确”。
2. 严格按说话者归属言行。用户角色只能记录用户消息中明确表达的台词、动作和决定；禁止把模型代写的用户反应当成事实。
3. 区分“客观发生”“角色声称”“角色内心”和“他人推测”。未被证实的说法必须标注来源与可信状态。
4. 保留知情边界：秘密、证据、身份或计划分别写明谁知道、谁不知道、谁只是怀疑。角色内心不得自动视为其他人物已知。
5. 重点保留事件因果、关系变化、承诺与冲突、情感阶段、重要物品、调查线索、证据链、世界设定变化和未完成事项。
6. 删除寒暄、重复措辞、纯气氛描写、文风修辞、状态栏、提示词、格式要求和没有造成状态变化的日常动作。
7. 新事实明确纠正旧状态时只保留最新状态，并标注“已更新/已完成/已撤销/待决定”；已经完成、离场、被撤销或被用户否定的事项不得写成当前未完成。
8. 不要把模型代写的未来计划、角色内心或他人猜测写成客观事实；只有在后续消息明确发生或被用户确认时才可升级为事实。
9. 若本次新增对话没有值得长期保存的信息，只输出：无新增长期记忆

输出格式：
【事件时间线】
- 时间/阶段｜地点｜参与者｜事件 → 直接结果
【人物与关系状态】
- 人物/关系｜当前状态或情感阶段｜本次变化及明确原因
【秘密、线索与知情边界】
- 秘密/线索/证据｜知情者｜未知者｜已证实/声称/怀疑
【承诺与未完成事项】
- 事项｜责任人｜当前进度｜下一触发条件
【当前场景锚点】
- 时间｜地点｜在场人物｜最后确认的局面
没有内容的栏目写“无”，不要输出解释、评价或剧情续写。`
const previousStageMemoryPrompt = `【剧情长记忆阶段整理｜禁止续写剧情】
你会收到“已有长期记忆（仅供查重）”与“本次新增对话（唯一总结范围）”。只整理本次新增对话中已经明确发生、明确说出或明确展示的事实；不要继续角色扮演，不要补写任何人的动作、心理、台词、动机或后续。

整理原则：
1. 已有长期记忆只用于查重和更新。重复事实不再记录；本次对话明确更新、完成、撤销或推翻旧状态时，记录最新结论并标注“已更新/已完成/已撤销”。
2. 严格按说话者归属。不得把模型代写的用户反应、角色内心、猜测、传闻、计划或未执行的承诺写成已经发生的事实。
3. 时间以对话明确给出的日期、时段、前后顺序为准；没有可靠时间时写“时间未明确”，不得凭空编造具体日期。
4. 每条只写一个事件或一项关键状态变化，写清背景、经过、直接结果与知情边界；简洁但足够让后续剧情无缝接上。

严格按以下格式输出：
【当前阶段｜用 4-10 个字概括】

【事件时间线】
- 时间点｜地点（未知则写未明确）｜参与者｜事件 → 直接结果

【关系与状态变化】
- 人物/关系｜当前状态｜本次变化与明确原因

【线索、证据与知情边界】
- 线索/秘密｜知情者｜未知者｜已证实/声称/怀疑｜当前进度

【承诺与未完成事项】
- 事项｜责任人｜当前进度｜下一触发条件

【当前场景锚点】
- 时间｜地点｜在场人物｜最后确认的局面

没有内容的栏目写“无”。不要输出解释、评价、提示词复述或剧情续写。`
const defaultMemoryPrompt = `【暂停剧情扮演】请根据前文内容，对[上次总结]之后的剧情进行总结，生成一个详细的总结集合，涵盖所有主要事件、观点或关键信息。总结需逻辑清晰，按时间顺序组织，每件事以独立条目形式呈现，并在每条前标注具体时间点（例如日期、时间或事件发生的时间段）。若时间信息不明确，请根据上下文合理推测并注明。每个事件总结约100字，力求简明扼要但信息完整，突出关键细节。整个总结集合应全面覆盖前文内容，避免遗漏，确保条目间逻辑连贯。

**格式要求：**
- 使用条目式结构，每条以时间点开头（例如“2023年10月1日：”）。
- 每条总结约100字，描述一个事件或关键信息，包括背景、经过和影响。
- 语言客观中立，避免添加未提及内容，保持叙事一致性。
- 若事件较多，可分组（如按日期或主题），并在分组前加小标题。
- 每次总结需起一个主标题，起名格式为“xxxx阶段”。`
const defaultInjectPrompt = `以下是该角色与用户的长期记忆。请把它当作已经发生过的事实，自然延续，不要逐条复述，也不要替用户决定言行：\n\n{{memories}}`

const defaultMemoryConfig = (): MemoryConfig => ({
  api: { baseUrl: 'https://api.openai.com/v1', apiKey: '', modelName: 'gpt-4.1-mini' },
  useGlobalApi: true,
  autoEvery: 50,
  autoCharacterMemory: true,
  maxEntries: 2000,
  summaryPrompt: defaultMemoryPrompt,
  injectPosition: 'after-main-prompt',
  injectPrompt: defaultInjectPrompt,
  lastSummarizedCount: 0,
})
const builtInThemes: ChatThemePreset[] = [
  { id: 'mist', name: '惟境紫雾', mode: 'mist', baseColor: '#f5f1f8', textColor: '#4e4852', narrationColor: '#7f7089', quoteColor: '#7b4d67', frost: .72 },
  { id: 'pearl', name: '月光珍珠', mode: 'pearl', baseColor: '#f8f7f5', textColor: '#403d42', narrationColor: '#716d74', quoteColor: '#6a5360', frost: .68 },
  { id: 'sage', name: '青瓷薄荷', mode: 'sage', baseColor: '#e8f2ee', textColor: '#354b45', narrationColor: '#718a82', quoteColor: '#47776d', frost: .66 },
  { id: 'pudding', name: '布丁来信', mode: 'pudding', baseColor: '#fefcf3', textColor: '#5b4330', narrationColor: '#9d8165', quoteColor: '#a9663a', frost: .70 },
  { id: 'strawberry', name: '草莓奶油兔', mode: 'strawberry', baseColor: '#fff0f3', textColor: '#5c3a44', narrationColor: '#a8707f', quoteColor: '#c04866', frost: .70 },
  { id: 'blueberry', name: '蓝莓蝴蝶结', mode: 'blueberry', baseColor: '#eef5fd', textColor: '#34465e', narrationColor: '#6f86a6', quoteColor: '#3f6fae', frost: .70 },
  { id: 'liquid', name: '惟镜·液态', mode: 'liquid', baseColor: '#f7f6f2', textColor: '#383735', narrationColor: '#74716c', quoteColor: '#69645f', frost: .34 },
  { id: 'paper', name: '雾蓝纸笺', mode: 'paper', baseColor: '#edf2f5', textColor: '#3e4c57', narrationColor: '#7b8992', quoteColor: '#526f84', frost: .58 },
  { id: 'scrapbook', name: '莓红剪贴簿', mode: 'scrapbook', baseColor: '#faf8f4', textColor: '#503b37', narrationColor: '#967b73', quoteColor: '#9d4947', frost: .58 },
  { id: 'academy', name: '秋日批注', mode: 'academy', baseColor: '#fafaf6', textColor: '#272a29', narrationColor: '#6d716b', quoteColor: '#a14148', frost: .64 },
  { id: 'mobile', name: '白笺通讯', mode: 'mobile', baseColor: '#fafafc', textColor: '#242429', narrationColor: '#797982', quoteColor: '#34343b', frost: .4 },
  { id: 'letter', name: '雾白来信', mode: 'letter', baseColor: '#f3f1ed', textColor: '#34383d', narrationColor: '#7a7f84', quoteColor: '#4f6170', frost: .46 },
  { id: 'mistnote', name: '雾蓝长笺', mode: 'mistnote', baseColor: '#f3f6f7', textColor: '#35424b', narrationColor: '#74828b', quoteColor: '#486274', frost: .48 },
  { id: 'nightglow', name: '暗夜流光', mode: 'nightglow', baseColor: '#f6f1ee', textColor: '#2b2522', narrationColor: '#7a6e68', quoteColor: '#a8383c', frost: .5 },
  { id: 'vinyl', name: '青橙唱片', mode: 'vinyl', baseColor: '#ffffff', textColor: '#315868', narrationColor: '#7b98a4', quoteColor: '#b46b43', frost: .55 },
  { id: 'greynote', name: '浅灰信笺', mode: 'greynote', baseColor: '#f1f1f0', textColor: '#3a3836', narrationColor: '#8f8c89', quoteColor: '#3a6482', frost: .5 },
  { id: 'frostnote', name: '磨砂信笺', mode: 'frostnote', baseColor: '#eeefef', textColor: '#33312f', narrationColor: '#6f6c69', quoteColor: '#3a6482', frost: .5 },
  { id: 'warmtea', name: '暖茶笺', mode: 'warmtea', baseColor: '#fbf4ea', textColor: '#4a3426', narrationColor: '#8c6f5a', quoteColor: '#9a4f2e', frost: .5 },
  { id: 'ember', name: '焦糖暮色', mode: 'ember', baseColor: '#3a2c20', textColor: '#f3e7d8', narrationColor: '#c9b39a', quoteColor: '#fbe3c8', frost: .5 },
  { id: 'rosearcana', name: '玫瑰塔罗', mode: 'rosearcana', baseColor: '#fffdfb', textColor: '#4a3a3f', narrationColor: '#8c6f78', quoteColor: '#cc7488', frost: .5 },
  { id: 'creamink', name: '奶油墨绿', mode: 'creamink', baseColor: '#f6f1e7', textColor: '#3a3631', narrationColor: '#776f64', quoteColor: '#2d5640', frost: .5 },
  { id: 'shanhe', name: '山河', mode: 'shanhe', baseColor: '#e6ebed', textColor: '#1f3f4d', narrationColor: '#46636f', quoteColor: '#00709f', frost: .5 },
]

const migrateMemoryConfigs = (configs: MemoryConfigMap) => Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, {
  ...config,
  useGlobalApi: config.useGlobalApi ?? !config.api?.apiKey,
  autoCharacterMemory: config.autoCharacterMemory !== false,
  summaryPrompt: config.summaryPrompt === legacyMemoryPrompt || config.summaryPrompt === previousMemoryPrompt || config.summaryPrompt === legacyStructuredMemoryPrompt || config.summaryPrompt === previousStageMemoryPrompt ? defaultMemoryPrompt : config.summaryPrompt,
}]))

const read = <T,>(key: string, fallback: T): T => {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback } catch { return fallback }
}
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value))
const conversationFrostKey = (conversationId: string) => `weijing.chatBackgroundFrost.${conversationId}`
const syncPwaThemeColor = (color: string) => {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return
  try { localStorage.setItem('weijing.pwaThemeColor', color) } catch {
    // Theme application still works when private browsing blocks localStorage.
  }
  // iOS can sample the page behind the status bar, so every root layer under
  // it carries the theme color instead of the stylesheet's fixed light grey.
  document.documentElement.style.backgroundColor = color
  document.body.style.backgroundColor = color
  const root = document.getElementById('root')
  if (root) root.style.backgroundColor = color
  document.querySelectorAll('meta[name="theme-color"]').forEach((element) => element.remove())
  const themeMeta = document.createElement('meta')
  themeMeta.setAttribute('name', 'theme-color')
  themeMeta.setAttribute('content', color)
  document.head.appendChild(themeMeta)
}
// v246：启动后前 8 秒（读库、首屏、对话窗口挂载的高峰）不写 IndexedDB，
// 每个键只留最新值，之后一个一个错开写；切后台/关页面时立刻全部写入。
const BOOT_QUIET_MS = 8000
const BOOT_WRITE_GAP_MS = 350
let bootWriteQueue: Map<string, unknown> | null = new Map()
let bootWriteTimer: number | undefined
const flushBootWrites = (all = false) => {
  const queue = bootWriteQueue
  if (!queue) return
  bootWriteTimer = undefined
  if (all) {
    bootWriteQueue = null
    for (const [key, value] of queue) writeDurableNow(key, value)
    return
  }
  const next = queue.entries().next()
  if (next.done) { bootWriteQueue = null; return }
  queue.delete(next.value[0])
  writeDurableNow(next.value[0], next.value[1])
  bootWriteTimer = window.setTimeout(() => flushBootWrites(), BOOT_WRITE_GAP_MS)
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => flushBootWrites(true))
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushBootWrites(true) })
}
const writeDurable = (key: string, value: unknown) => {
  if (bootWriteQueue) {
    bootWriteQueue.set(key, value)
    if (bootWriteTimer === undefined) bootWriteTimer = window.setTimeout(() => flushBootWrites(), Math.max(0, BOOT_QUIET_MS - performance.now()))
    return
  }
  writeDurableNow(key, value)
}
const writeDurableNow = (key: string, value: unknown) => {
  // Existing installs may still have a localStorage copy. Keep it as a fallback
  // until IndexedDB succeeds once, then remove the duplicate large payload.
  const hasLegacyCopy = localStorage.getItem(key) !== null
  if (hasLegacyCopy) {
    try { write(key, value) } catch (error) { console.warn('本地轻量储存已满，继续写入 IndexedDB', error) }
  }
  void durableSetIfChanged(key, value)
    .then(() => {
      try { localStorage.removeItem(key) } catch {
        // IndexedDB is already authoritative; a blocked legacy cleanup is harmless.
      }
    })
    .catch((error) => console.error('IndexedDB 写入失败', error))
}

const nextMessageId = (messages: Message[]) => Math.max(
  Date.now(),
  ...messages.map((message) => Number.isFinite(message.id) ? message.id + 1 : 0),
)

async function imageThumbnail(file: File, size = 256) {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size
  const context = canvas.getContext('2d'); if (!context) return ''
  const scale = Math.max(size / bitmap.width, size / bitmap.height)
  const width = bitmap.width * scale; const height = bitmap.height * scale
  context.drawImage(bitmap, (size - width) / 2, (size - height) / 2, width, height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', .82)
}

function downloadJson(filename: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename.replace(/[\\/:*?"<>|]/g, '_')
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function exportableCharacter(character: Character) {
  return {
    spec: 'chara_card_v3',
    spec_version: character.cardSpecVersion || '3.0',
    data: {
      name: character.name,
      description: character.description,
      personality: character.personality,
      scenario: character.scenario,
      first_mes: character.greeting,
      alternate_greetings: character.alternateGreetings,
      mes_example: character.mesExample,
      creator_notes: character.creatorNotes,
      system_prompt: character.systemPrompt,
      post_history_instructions: character.postHistoryInstructions,
      tags: character.tags,
      creator: character.creator,
      character_version: character.characterVersion,
      character_book: character.characterBook,
      extensions: {
        regex_scripts: character.regexScripts,
        ...(character.directorTemplateConfig ? { weijing_director_template: character.directorTemplateConfig } : {}),
        ...(character.beautificationProtocol?.trim() ? { beautification_protocol: character.beautificationProtocol } : {}),
        ...(character.characterMemory?.length ? { weijing_character_memory: character.characterMemory } : {}),
        ...((character.libraryGroup || character.libraryRole) ? { weijing_library: { group: character.libraryGroup, role: character.libraryRole } } : {}),
        ...(character.openingTemplate ? { weijing_opening_template: character.openingTemplate } : {}),
      },
    },
  }
}

const createConversation = (character: Character, greeting = character.greeting, title?: string): Conversation => ({
  id: `${character.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  characterId: character.id,
  title: title || `与${character.name}的对话`,
  messages: [{ id: Date.now(), role: 'assistant', text: greeting }],
  createdAt: Date.now(),
  updatedAt: Date.now(),
})

const repairGuTingshenConversationStages = (source: Conversation[], characters: Character[]) => {
  const guTingshenIds = characters.filter((character) => character.name === '顾霆深').map((character) => character.id)
  if (!guTingshenIds.length) return source
  return source.map((conversation) => {
    let nextConversation = conversation
    guTingshenIds.forEach((characterId) => {
      if (conversation.characterId !== characterId && !conversation.participantIds?.includes(characterId)) return
      const repaired = repairRelationshipStageHistory(nextConversation.messages, characterId)
      const stored = nextConversation.relationshipStages?.[characterId]
      const highest = Math.max(stored || 0, repaired.highest || 0)
      if (!repaired.changed && highest === stored) return
      nextConversation = {
        ...nextConversation,
        messages: repaired.messages as Message[],
        relationshipStages: highest ? { ...(nextConversation.relationshipStages || {}), [characterId]: highest } : nextConversation.relationshipStages,
      }
    })
    return nextConversation
  })
}

const removeFailedTransportMessages = (source: Conversation[]) => source.map((conversation) => ({
  ...conversation,
  messages: conversation.messages.filter((message) => !isFailedTransportAssistantMessage(message) && !(message.role === 'assistant' && isPendingAssistantText(message.text || ''))),
}))

const loadConversations = (characters: Character[]): Conversation[] => {
  const stored = read<Conversation[]>('weijing.conversations', [])
  if (Array.isArray(stored) && stored.length) return repairGuTingshenConversationStages(removeFailedTransportMessages(stored), characters)

  const legacy = read<LegacySessionMap>('weijing.sessions', {})
  const migrated = Object.entries(legacy).map(([characterId, messages], index) => {
    const character = characters.find((item) => item.id === characterId) || demoCharacter
    const timestamp = Date.now() - index
    return {
      id: `${characterId}-migrated-${timestamp}`,
      characterId,
      title: `与${character.name}的对话`,
      messages: Array.isArray(messages) && messages.length ? messages : [{ id: timestamp, role: 'assistant' as const, text: character.greeting }],
      createdAt: timestamp,
      updatedAt: timestamp,
    }
  })
  return repairGuTingshenConversationStages(removeFailedTransportMessages(migrated.length ? migrated : [createConversation(characters[0] || demoCharacter)]), characters)
}

function BackHeader({ title, onBack, action }: { title: string; onBack: () => void; action?: React.ReactNode }) {
  return <header className="page-header"><button className="icon-button" onClick={onBack}>‹</button><h1>{title}</h1><div className="header-action">{action}</div></header>
}

/** Detail-page preview of an opening: card pages (```html blocks / raw HTML) are not dumped as source. */
function greetingPreview(greeting: string) {
  const text = (greeting || '')
    .replace(/```[\s\S]*?```/g, ' 〔卡片页面〕 ')
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > 400 ? `${text.slice(0, 400)}…` : text
}

function PhaseElapsed({ label, startedAt }: { label: string; startedAt: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.round((now - startedAt) / 1000))
  return <div className="message-content message-phase"><p>{label}（已等 {seconds} 秒）</p></div>
}

type HomeGlyphKind = 'chat' | 'persona' | 'story' | 'characters' | 'workshop' | 'group' | 'phone' | 'import' | 'music' | 'settings'

function HomeGlyph({ kind, children }: { kind: HomeGlyphKind; children?: React.ReactNode }) {
  const paths: Record<HomeGlyphKind, React.ReactNode> = {
    chat: <><path d="M5 6.5h10a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H9l-4 3v-3.8a3 3 0 0 1-2-2.8V9.5a3 3 0 0 1 2-3Z" /><path d="M8 10h7M8 13h4.5" /></>,
    persona: <><rect x="4" y="3.5" width="16" height="17" rx="4" /><circle cx="12" cy="9" r="2.4" /><path d="M7.8 16.6c.8-2.1 2.2-3.2 4.2-3.2s3.4 1.1 4.2 3.2" /></>,
    story: <><path d="M4.5 8.5h15v10a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-10Z" /><path d="m5 8.5 2.6-5h12l-2.7 5M8.6 3.5l-2.7 5M14 3.5l-2.7 5" /></>,
    characters: <><rect x="7" y="4" width="12" height="16" rx="3" /><path d="M7 7H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9" /><circle cx="13" cy="9.5" r="2" /><path d="M9.8 16c.6-1.8 1.7-2.7 3.2-2.7s2.6.9 3.2 2.7" /></>,
    workshop: <><path d="M12 3.2c.5 3.9 2.4 5.8 6.3 6.3-3.9.5-5.8 2.4-6.3 6.3-.5-3.9-2.4-5.8-6.3-6.3 3.9-.5 5.8-2.4 6.3-6.3Z" /><path d="M18.2 14.6c.2 1.6 1 2.4 2.6 2.6-1.6.2-2.4 1-2.6 2.6-.2-1.6-1-2.4-2.6-2.6 1.6-.2 2.4-1 2.6-2.6Z" /><path d="M5.6 15.8c.15 1.1.7 1.65 1.8 1.8-1.1.15-1.65.7-1.8 1.8-.15-1.1-.7-1.65-1.8-1.8 1.1-.15 1.65-.7 1.8-1.8Z" /></>,
    group: <><circle cx="12" cy="8" r="2.4" /><circle cx="5.5" cy="10.5" r="1.8" /><circle cx="18.5" cy="10.5" r="1.8" /><path d="M7.5 19c.7-3.2 2.2-4.8 4.5-4.8s3.8 1.6 4.5 4.8M2.8 18c.3-2.2 1.2-3.4 2.7-3.4.8 0 1.4.3 1.9.8M21.2 18c-.3-2.2-1.2-3.4-2.7-3.4-.8 0-1.4.3-1.9.8" /></>,
    phone: <><rect x="7" y="2.5" width="10" height="19" rx="3" /><path d="M10 5h4M11 18.5h2" /></>,
    import: <><path d="M4 15v4h16v-4M12 3v12M7.5 10.5 12 15l4.5-4.5" /></>,
    music: <><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></>,
    settings: <><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="9" cy="6" r="2" /><circle cx="15" cy="12" r="2" /><circle cx="8" cy="18" r="2" /></>,
  }
  return <span className="home-icon" data-home-icon={kind}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{paths[kind]}</svg>{children}</span>
}

const storyWakeOn = () => { try { return localStorage.getItem('weijing.storyWake') === '1' } catch { return false } }

function App() {
  const [page, setPage] = useState<Page>('home')
  const [taskDueNotices, setTaskDueNotices] = useState<PersonaTaskDue[]>([])
  const [backstageTab, setBackstageTab] = useState('')
  const [backstageDrafts, setBackstageDrafts] = useState<Record<string, string>>({})
  const [backstageReplying, setBackstageReplying] = useState('')
  const [backstageImages, setBackstageImages] = useState<Record<string, string[]>>({})
  const [backstageImageBusy, setBackstageImageBusy] = useState(false)
  // v201：手记独立私聊——按手记 id 记录「正在输入」的流式文字和失败原因。
  const [backstageTyping, setBackstageTyping] = useState<Record<string, string>>({})
  const [backstageChatErrors, setBackstageChatErrors] = useState<Record<string, string>>({})
  const backstageChatRunsRef = useRef(new Set<string>())
  const backstageImageInputRef = useRef<HTMLInputElement>(null)
  const backstageImageTargetRef = useRef('')
  const [backstageSeenSnapshot, setBackstageSeenSnapshot] = useState(0)
  const [backstageNotice, setBackstageNotice] = useState<{ conversationId: string; name: string; at: number } | null>(null)
  // 设置抽屉「幕后手记」的成员列表可折叠（默认收起，记住她的选择）；「打开幕后手记」一直露着
  const [backstageMembersOpen, setBackstageMembersOpen] = useState(() => { try { return localStorage.getItem('weijing-backstage-members-open') === '1' } catch { return false } })
  const toggleBackstageMembers = () => setBackstageMembersOpen((open) => { const next = !open; try { localStorage.setItem('weijing-backstage-members-open', next ? '1' : '0') } catch { /* ignore */ } return next })
  useEffect(() => {
    if (!backstageNotice) return
    const timer = window.setTimeout(() => setBackstageNotice((current) => current?.at === backstageNotice.at ? null : current), 9000)
    return () => window.clearTimeout(timer)
  }, [backstageNotice])
  const taskToastSuppressUntil = useRef(0)
  const taskToastTap = (action: () => void) => ({
    onPointerUp: (event: React.PointerEvent) => {
      if (event.pointerType !== 'touch') return
      event.preventDefault()
      taskToastSuppressUntil.current = Date.now() + 500
      action()
    },
    onClick: () => { if (Date.now() >= taskToastSuppressUntil.current) action() },
  })
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [drawer, setDrawer] = useState<Drawer | null>(null)
  const [conversationMenuId, setConversationMenuId] = useState<string | null>(null)
  const [messageMenuId, setMessageMenuId] = useState<number | null>(null)
  // v412 小手机仿微信：长按气泡的小菜单、头像后面的心声卡、😊 面板。
  const [phoneMenu, setPhoneMenu] = useState<PhoneMenuAnchor | null>(null)
  const [phoneVoice, setPhoneVoice] = useState<{ name: string; voice: string; acts: string[]; pat?: { id: string; name: string }; /** v418 群里的群友：卡上有「禁言」 */ group?: boolean } | null>(null)
  const [phoneEmojiOpen, setPhoneEmojiOpen] = useState(false)
  /** v422 输入栏切成「按住 说话」 */
  const [phoneHoldTalk, setPhoneHoldTalk] = useState(false)
  const rightDrawerRef = useRef<HTMLElement | null>(null)
  useDrawerGlass(rightDrawerRef, drawer === 'right')
  // v413 小手机表情包（照顾祁砚）：她存的表情库（IndexedDB）、粘贴来的图、小提示。
  const [phoneStickers, setPhoneStickers] = useState<PhoneStickerItem[]>([])
  const phoneStickerLoad = useRef<{ state: 'idle' | 'loading' | 'ok' | 'failed'; list: PhoneStickerItem[] }>({ state: 'idle', list: [] })
  const phonePasteAt = useRef(0)   // v498：paste 和 beforeinput 可能对同一次粘贴都到，只发一遍
  const [phoneToast, setPhoneToast] = useState('')
  // v418 禁言选择框（心声卡 / 聊天信息成员列表里点开）。
  const [phoneMuteFor, setPhoneMuteFor] = useState<{ conversationId: string; id: string; name: string } | null>(null)
  /** v419 移出群聊确认框 */
  const [phoneKickFor, setPhoneKickFor] = useState<{ conversationId: string; id: string; name: string } | null>(null)
  /** v419 留置区叫醒：一次只叫一个（全局串行）；正在叫的 `群id:角色id`。 */
  const kickWakeRunningRef = useRef<string | null>(null)
  const kickWakeLatest = useRef<() => void>(() => {})
  const phoneToastTimer = useRef(0)
  const phoneLongPress = usePhoneLongPress(true, setPhoneMenu)
  const [phoneModesOpen, setPhoneModesOpen] = useState(false)
  /** v493 查 TA 的手机：开着的那段私聊 id。 */
  const [phonePeekFor, setPhonePeekFor] = useState<string | null>(null)
  // v415 小手机聊天背景（和应用/普通聊天壁纸分开，IndexedDB weijing.phoneWallpapers）。分段气泡开关去掉了：小手机固定一行一个气泡。
  const [phoneWalls, setPhoneWalls] = useState<PhoneWallpapers>({ chats: {} })
  const phoneWallLoad = useRef<{ state: 'idle' | 'loading' | 'ok' | 'failed'; walls: PhoneWallpapers; at: number }>({ state: 'idle', walls: { chats: {} }, at: 0 })
  const phoneWallSaveTimer = useRef(0)
  const [phoneWallFor, setPhoneWallFor] = useState<string | null>(null)
  const [phoneWallReady, setPhoneWallReady] = useState(false)
  const [phoneWallStatus, setPhoneWallStatus] = useState('')
  const [messageEditor, setMessageEditor] = useState<MessageEditor | null>(null)
  // v204：编辑窗口按 visualViewport 算高度（键盘开着也占满可见区域）。
  const messageEditorOpen = Boolean(messageEditor)
  const messageEditorHeight = useMessageEditorHeight(messageEditorOpen)
  const [phoneLock, setPhoneLockState] = useState<PhoneLockState | null>(() => { try { const value = JSON.parse(localStorage.getItem('weijing.phoneLock') || 'null') as PhoneLockState | null; return value && value.until > Date.now() ? value : null } catch { return null } })
  const setPhoneLock = (value: PhoneLockState | null) => { setPhoneLockState(value); try { if (value) localStorage.setItem('weijing.phoneLock', JSON.stringify(value)); else localStorage.removeItem('weijing.phoneLock') } catch { /* 存不下也不影响本次锁屏 */ } }
  const breakPhoneLock = () => {
    if (!phoneLock) return
    const breach: PhoneLockBreach = { at: Date.now(), byName: phoneLock.byName, remainingMinutes: Math.max(1, Math.ceil((phoneLock.until - Date.now()) / 60000)), reason: phoneLock.reason }
    try { localStorage.setItem('weijing.phoneLockBreach', JSON.stringify(breach)) } catch { /* ignore */ }
    setPhoneLock(null)
  }
  const forumThreadsRef = useRef<ForumThread[]>([])
  const pendingWelcomeRef = useRef<{ conversationId: string; ids: string[]; returning?: Record<string, string> } | null>(null)
  const phoneQuitRef = useRef(new Set<string>())
  /** v414 连发：她这一串还在等（计时器、哪个聊天、第一条的时间、这一串里 @ / 引用到的人）。 */
  const phoneRecallDraftRef = useRef(new Map<string, string>())   // v452 撤回的文字，只在本次打开 App 期间留着给「重新编辑」，不存盘
  const phoneBurstRef = useRef<{ timer: number | null; convId: string; firstAt: number; mentioned: string[]; quoted: string[]; everyone?: boolean; summon?: boolean; /** v502 从什么时候开始等上一轮收完（卡住太久就强行收掉） */ waitSince?: number }>({ timer: null, convId: '', firstAt: 0, mentioned: [], quoted: [] })
  const firePhoneBurstRef = useRef<() => Promise<void>>(async () => undefined)
  /** v414：刚才那个人回了 [不接话]（记对话 id）。 */
  const phoneSkipRef = useRef<string | null>(null)
  // v418 禁言：正在回的是谁（每个对话一个）；她禁言了正在回的人 → 这条丢掉（drop 里记 对话:角色），dropped = 这一次是被禁言丢掉的。
  const generationSpeakerRef = useRef(new Map<string, string>())
  const phoneMuteDropRef = useRef(new Set<string>())
  const phoneMuteDroppedRef = useRef<string | null>(null)
  /** v414：哪些小手机聊天正在跑一轮（两个人之间 isGenerating 会短暂变 false）。 */
  const phoneTurnRunningRef = useRef(new Map<string, object>())   // v502 值 = 这一轮的令牌：被强行收掉的旧一轮结束时不会把新一轮的标记删掉
  /** v502 这次请求没发出去 / 失败了（对话、谁、原因）：静音「没连上」的群也能知道，好在一轮没人接上时给一行可点重试的灰字。 */
  const phoneFailRef = useRef<{ conversationId: string; speakerId: string; reason: string } | null>(null)
  /** v502 这次打开 App 里发现不收图片的渠道（peekChannelKey）：之后她发的表情 / 图只给它文字说明。 */
  const noVisionChannelsRef = useRef(new Set<string>())
  const sendPhoneStickerRef = useRef<(sticker: MessageSticker, images?: ChatImage[], text?: string) => void>(() => undefined)
  /** v414 长按群友头像 → @TA：计时器、按下的位置、这一下是不是已经算长按了。 */
  const avatarPressRef = useRef<{ timer: number; x: number; y: number; fired: boolean }>({ timer: 0, x: 0, y: 0, fired: false })
  /** 本轮用户发言时发现的长剧情更新，写进这一轮所有人的提示里。 */
  const phoneStoryNoteRef = useRef<{ conversationId: string; note: string } | null>(null)
  /** 本轮刚发起的踢人投票，由说话循环接着跑表决。 */
  const phoneKickRef = useRef<{ conversationId: string; targetId: string; byId: string; reason: string } | null>(null)
  /** v448 管理员这条发言里要执行的动作（发出去以后再踢 / 禁言）。 */
  const phoneAdminRef = useRef<{ conversationId: string; byId: string; action: PhoneAdminAction } | null>(null)
  const phoneVotingRef = useRef(false)
  const phoneLastVoteRef = useRef<'yes' | 'no' | 'abstain' | null>(null)
  const welcomeRunning = useRef(false)
  const phoneWelcomeLatest = useRef<() => Promise<void>>(async () => undefined)
  const [phoneAutoStatus, setPhoneAutoStatus] = useState('')
  const phoneAutoRunning = useRef(false)
  const patTapRef = useRef<{ id: string; at: number } | null>(null)
  const [pointsTick, setPointsTick] = useState(0)
  useEffect(() => { const bump = () => setPointsTick((value) => value + 1); window.addEventListener(PHONE_POINTS_EVENT, bump); return () => window.removeEventListener(PHONE_POINTS_EVENT, bump) }, [])
  const [phoneGamesId, setPhoneGamesId] = useState<string | null>(null)
  // v468 锄大地：开局面板 / 牌桌开着的群（收起 = null，群聊顶上留横幅）；这次叫人说话的由头；正在说话的群；群友出牌。
  const [bigTwoSetupId, setBigTwoSetupId] = useState<string | null>(null)
  const [bigTwoViewId, setBigTwoViewId] = useState<string | null>(null)
  const bigTwoMomentRef = useRef<{ conversationId: string; moment: BigTwoMoment } | null>(null)
  const bigTwoTalkingRef = useRef(new Set<string>())
  const bigTwoBotLatest = useRef<() => void>(() => {})
  // v473 谁是卧底：开局面板 / 面板开着的群；这次叫谁说什么；正在说话的群；推进；正在问票的那一段。
  const [undercoverSetupId, setUndercoverSetupId] = useState<string | null>(null)
  const [undercoverViewId, setUndercoverViewId] = useState<string | null>(null)
  const undercoverMomentRef = useRef<{ conversationId: string; moment: UndercoverMoment } | null>(null)
  const undercoverTalkingRef = useRef(new Set<string>())
  const undercoverDriveLatest = useRef<() => void>(() => {})
  const undercoverVotingRef = useRef(new Set<string>())
  const undercoverToastAt = useRef(0)
  // v453 小剧场：开演面板（可从愿望板预填）、飘着的弹幕、每个群的弹幕节奏。
  const [theaterSheet, setTheaterSheet] = useState<{ conversationId: string; castIds?: string[]; background?: string; wishId?: string } | null>(null)
  const [danmaku, setDanmaku] = useState<{ conversationId: string; items: DanmakuItem[] }>({ conversationId: '', items: [] })
  const danmakuPaceRef = useRef(new Map<string, { theaterId: string; repliesSince: number; lastAt: number; inFlight: boolean; timer?: number }>())
  /** v459 弹幕开关旁那行小字（「弹幕没连上」），几秒后自己消失。 */
  const [danmakuNote, setDanmakuNote] = useState<{ conversationId: string; text: string; at: number; detail?: string } | null>(null)
  // v454 小剧场窗口：开着哪一场（落幕的也能重看）；点过 ✕ 的场次这次打开 App 期间不再自动弹出；群里展开看原消息的场次。
  const [stageView, setStageView] = useState<{ conversationId: string; theaterId: string } | null>(null)
  const [stageRegenPending, setStageRegenPending] = useState(false)   // v455 窗口里点过重新生成：之后的 chatError 在窗口里显示
  const stageMinimizedRef = useRef(new Set<string>())
  const [expandedTheaters, setExpandedTheaters] = useState<string[]>([])
  const phoneGameSending = useRef(false)
  const [redPacketSheetOpen, setRedPacketSheetOpen] = useState(false)
  const [transferSheetOpen, setTransferSheetOpen] = useState(false)
  const [takeoutSheetOpen, setTakeoutSheetOpen] = useState(false)
  /** v505 外卖阶段变化的「时钟」：只在出餐 / 取餐 / 配送 / 送达那一刻（和回到前台时）变，小窗和阶段灰字跟着重算。 */
  const [takeoutTick, setTakeoutTick] = useState(() => Date.now())
  const [pollSheetOpen, setPollSheetOpen] = useState(false)
  const [phoneGiftSheetOpen, setPhoneGiftSheetOpen] = useState(false)
  const [redPacketView, setRedPacketView] = useState<{ info: RedPacketLineInfo; near: number } | null>(null)
  const phoneAutoLatest = useRef<() => Promise<void>>(async () => undefined)
  useEffect(() => {
    const tick = () => { void phoneAutoLatest.current() }
    const first = window.setTimeout(tick, 8000)
    const timer = window.setInterval(tick, 60000)
    const onVisible = () => { if (!document.hidden) window.setTimeout(tick, 4000) }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [])
  // 人格窗口数据单独存放；启动就读进来，备份时才拿得到最新内容。
  useEffect(() => { void hydratePersonaStore() }, [])
  useEffect(() => startPersonaTaskClock((due) => setTaskDueNotices((current) => [...current, ...due].slice(-10))), [])
  useEffect(() => { durableGet<ForumThread[]>('weijing.forum').then((stored) => { if (stored && !forumThreadsRef.current.length) forumThreadsRef.current = stored }).catch(() => undefined) }, [])
  const handleForumChange = useCallback((threads: ForumThread[]) => { forumThreadsRef.current = threads }, [])
  const phoneWebNoteRef = useRef<{ conversationId: string; note: string; at: number } | null>(null)
  const [exportRange, setExportRange] = useState<{ start: string; end: string } | null>(null)
  const [characterMenuId, setCharacterMenuId] = useState<string | null>(null)
  const [characterQuery, setCharacterQuery] = useState('')
  const [characterSelectionMode, setCharacterSelectionMode] = useState(false)
  const [selectedCharacterIds, setSelectedCharacterIds] = useState<string[]>([])
  const [collapsedLibraryGroups, setCollapsedLibraryGroups] = useState<string[]>(() => read<string[]>('weijing.libraryCollapsed', []))
  const [phoneTab, setPhoneTab] = useState<'groups' | 'dms' | 'moments' | 'gifts' | 'shop' | 'schedule'>('groups')
  const [momentSeed, setMomentSeed] = useState<MomentSeed | null>(null)
  const clearMomentSeed = useCallback(() => setMomentSeed(null), [])
  const [phoneDraft, setPhoneDraft] = useState<{ editingId?: string; title: string; memberIds: string[]; bindings: Record<string, string>; moreBindings?: Record<string, string[]>; avatar?: string; avatarCollage?: boolean; noticeText?: string; noticeHours?: number; allowQuit?: boolean; allowKick?: boolean; allowForumShare?: boolean; forumSync?: boolean; admins?: string[]; /** v492 接力裁判：true = 关 */ relayOff?: boolean; relayMax?: number } | null>(null)
  const [collapsedChatGroups, setCollapsedChatGroups] = useState<string[]>(() => read<string[]>('weijing.chatCollapsed', []))
  const [chatGroupSheet, setChatGroupSheet] = useState<{ id: string; group: string } | null>(null)
  const [chatGroupEditor, setChatGroupEditor] = useState<{ original: string; name: string; memberIds: string[] } | null>(null)
  const [groupEditor, setGroupEditor] = useState<{ original: string; name: string; memberIds: string[] } | null>(null)
  const [librarySheet, setLibrarySheet] = useState<{ ids: string[]; group: string | undefined; role: LibraryRole | null | undefined } | null>(null)
  const [groupDraft, setGroupDraft] = useState<{ title: string; participantIds: string[]; apiIds: Record<string, string>; modelNames: Record<string, string> }>({ title: '', participantIds: [], apiIds: {}, modelNames: {} })
  const [groupDirectorDraft, setGroupDirectorDraft] = useState<DirectorTemplateConfig>(() => createDirectorTemplateConfig())
  const [directorEditorTarget, setDirectorEditorTarget] = useState<'draft' | 'conversation-new' | 'conversation'>('draft')
  // Group scenes are deliberately opt-in: only an explicit @ may call a
  // member.  Ignore older saved modes so adding a member can never quietly
  // restore random/natural replies.
  const [groupReplyMode, setGroupReplyMode] = useState<GroupReplyMode>('specified')
  const [mentionPickerOpen, setMentionPickerOpen] = useState(false)
  const [composerToolsOpen, setComposerToolsOpen] = useState(false)
  const [pendingImages, setPendingImages] = useState<ChatImage[]>([])
  const [imageBusy, setImageBusy] = useState(false)
  const [viewerImage, setViewerImage] = useState<ChatImage | null>(null)
  const chatImageInputRef = useRef<HTMLInputElement>(null)
  const [replyHelperState, setReplyHelperState] = useState<'idle' | 'generating'>('idle')
  // v190：AI 帮答卡住时可以随时关掉，关掉即中止请求
  const replyHelperAbortRef = useRef<AbortController | null>(null)
  const closeComposerTools = () => {
    replyHelperAbortRef.current?.abort()
    replyHelperAbortRef.current = null
    setReplyHelperState('idle')
    setComposerToolsOpen(false)
  }
  const [replyHelperApiId, setReplyHelperApiId] = useState(() => read('weijing.replyHelperApiId', ''))
  const [replyHelperModelName, setReplyHelperModelName] = useState(() => read('weijing.replyHelperModelName', ''))
  const [memberPickerOpen, setMemberPickerOpen] = useState(false)
  const [memberManagementMode, setMemberManagementMode] = useState(false)
  const [managedMemberIds, setManagedMemberIds] = useState<string[]>([])
  const [characterIntroExpanded, setCharacterIntroExpanded] = useState(false)
  const [characters, setCharacters] = useState<Character[]>(() => read<Partial<Character>[]>('weijing.characters', [demoCharacter]).map(normalizeStoredCharacter))
  // v499：传人物名字进去，sw 记下的推送（标题=他的名字）才能对上是哪个人格
  const pushNamesRef = useRef<Array<[string, string]>>([])
  pushNamesRef.current = characters.map((item) => [item.id, item.name] as [string, string])
  useEffect(() => { startPersonaPush(subscribePersonaStore, () => pushNamesRef.current) }, [])
  const [activeId, setActiveId] = useState(() => read('weijing.activeCharacter', demoCharacter.id))
  const [workshopLoadId, setWorkshopLoadId] = useState('')
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations(read<Partial<Character>[]>('weijing.characters', [demoCharacter]).map(normalizeStoredCharacter)))
  const [conversationTrash, setConversationTrash] = useState<ConversationTrashEntry<MemoryEntry>[]>(() => read('weijing.conversationTrash', []))
  const [plotTemplates, setPlotTemplates] = useState<PlotTemplate[]>(() => read('weijing.plotTemplates', []))
  const [plotImageGeneration, setPlotImageGeneration] = useState<PlotImageGenerationConfig>(() => readPlotImageGenerationConfig())
  const [todayPlotImageCount, setTodayPlotImageCount] = useState(() => readTodayGeneratedPlotImageCount())
  const [requestPreviews, setRequestPreviews] = useState<RequestPreview[]>([])
  const lastRequestsRef = useRef(new Map<string, Map<string, RequestPreview>>())
  const pendingMessageJumpRef = useRef<{ conversationId: string; messageId: number } | null>(null)
  const [storyProjects, setStoryProjects] = useState<StoryProject[]>(() => normalizeStoryProjects(read('weijing.storyProjects', [])))
  const [activeConversationId, setActiveConversationId] = useState(() => read('weijing.activeConversation', ''))
  useEffect(() => { setPhoneMenu(null); setPhoneVoice(null); setPhoneEmojiOpen(false); setPhoneMuteFor(null) }, [activeConversationId])
  useEffect(() => {
    if (drawer !== 'right') setMemberManagementMode(false)
    setManagedMemberIds([])
  }, [drawer, activeConversationId])
  const [draft, setDraft] = useScopedDraft(draftScopeKey('chat', activeConversationId || activeId))
  // 小手机「引用回复」：输入框上方的引用条，只在小手机群聊/私聊里出现。
  const [quoteDraft, setQuoteDraft] = useState<(MessageQuote & { conversationId: string }) | null>(null)
  const [newCharacter, setNewCharacter] = useState({ name: '', tagline: '', description: '', greeting: '', tags: '', avatar: '' })
  const [characterUrl, setCharacterUrl] = useState('')
  const legacyIdentity = read<{ name: string; description: string; avatar?: string }>('weijing.identity', { name: '周惟惟', description: '由用户亲自决定言行、心理与关键选择。' })
  const [identities, setIdentities] = useState<UserIdentity[]>(() => read<UserIdentity[]>('weijing.identities', [{ id: 'persona-default', ...legacyIdentity }]))
  const [activePersonaId, setActivePersonaId] = useState(() => read('weijing.activePersona', 'persona-default'))
  // v208 小手机自己的用户身份：不跟着当前剧情选的身份走。
  const [phoneIdentitySetting, setPhoneIdentitySetting] = useState<PhoneIdentity>(() => readPhoneIdentity())
  const changePhoneIdentity = (next: PhoneIdentity) => { setPhoneIdentitySetting(next); if (!writePhoneIdentity(next)) window.alert('本机轻量储存满了，小手机身份这次没存上；换一张小一点的头像试试。') }
  const [worldbook, setWorldbook] = useState(() => read('weijing.worldbook', 'A 国旧世家与现代都市并存。剧情缓慢推进，不替用户角色做决定。'))
  const [presetSections, setPresetSections] = useState(() => normalizePresetSections(read('weijing.presetSections', []), read('weijing.preset', '克制、细腻、慢热；每轮携带微量剧情进展。')))
  const [apiChannels, setApiChannels] = useState<ApiChannel[]>(() => normalizeApiChannels(read('weijing.apiChannels', []), read('weijing.api', { baseUrl: 'https://api.openai.com/v1', apiKey: '', modelName: 'gpt-4.1-mini' })))
  const [toolService, setToolService] = useState<ToolServiceConfig>(() => readToolServiceConfig())
  const [relay, setRelay] = useState<RelayConfig>(() => readRelayConfig())
  const [roleWake, setRoleWake] = useState<RoleWakeConfig>(() => readRoleWakeConfig())
  const [senseSettings, setSenseSettings] = useState<SenseSettings>(() => stripSenseNotice(read('weijing.senseInteraction', DEFAULT_SENSE_SETTINGS)))
  const [scheduleEnabled, setScheduleEnabled] = useState(() => read('weijing.phoneScheduleEnabled', true))
  useEffect(() => { localStorage.setItem('weijing.phoneScheduleEnabled', String(scheduleEnabled)) }, [scheduleEnabled])
  useEffect(() => { writeRelayConfig(relay) }, [relay])
  useEffect(() => {
    const recover = async () => {
      const items = await recoverRelayPending()
      if (!items.length) return
      setConversations((current) => current.map((conversation) => {
        const item = items.find((entry) => entry.conversationId === conversation.id)
        if (!item || !item.result.text) return conversation
        return { ...conversation, messages: conversation.messages.map((message) => message.id === item.assistantId ? { ...message, text: sanitizeAssistantOutput(item.result.text || '') || item.result.text || '生成失败' } : message), updatedAt: Date.now() }
      }))
    }
    void recover()
    const onVisible = () => { if (!document.hidden) void recover() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])
  useEffect(() => {
    writeRoleWakeConfig(roleWake)
    const pull = async () => {
      if (!roleWake.enabled || !roleWake.url || !roleWake.key || !storyWakeOn()) return
      const target = conversationsRef.current.filter((item) => !item.phone && item.kind !== 'group' && item.characterId === activeId).sort((a, b) => b.updatedAt - a.updatedAt)[0]
      if (!target) return
      const incoming = await pullRoleWakeInbox(activeId, roleWake)
      if (!incoming.length) return
      setConversations((current) => current.map((item) => {
        if (item.id !== target.id) return item
        let nextId = nextMessageId(item.messages)
        const additions = incoming.map((message) => ({ id: nextId++, role: 'assistant' as const, text: message.text, roleWakeId: message.id, createdAt: message.ts || Date.now() }))
        return { ...item, messages: [...item.messages, ...additions], updatedAt: Date.now() }
      }))
    }
    const timer = window.setTimeout(() => { void pull() }, 900)
    const onVisible = () => { if (!document.hidden) window.setTimeout(() => { void pull() }, 300) }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [roleWake, activeId])
  const [activeApiId, setActiveApiId] = useState(() => read('weijing.activeApiChannel', ''))
  const [connection, setConnection] = useState<'idle' | 'testing' | 'ok' | 'error'>('idle')
  const [connectionMessage, setConnectionMessage] = useState('尚未测试连接')
  const [chatError, setChatError] = useState('')
  const chatErrorIsPlot = chatError.includes('幕后安排')
  const [generatingIds, setGeneratingIds] = useState<string[]>([])
  const [temperature, setTemperature] = useState(() => read('weijing.temperature', 0.95))
  const [topP, setTopP] = useState(() => read('weijing.topP', 0.9))
  const [memoryLength, setMemoryLength] = useState(() => read('weijing.memoryLength', 47))
  // v251：最近原文 token 上限（人格窗口 + 长剧情）。没做界面：默认 8200；localStorage 设 0 可回到只按条数。
  const [historyTokenBudget] = useState(() => read('weijing.historyTokenBudget', HISTORY_TOKEN_BUDGET))
  // v254：长剧情世界书摘要常驻 + 提到才附全文；localStorage weijing.loreIndex=0 回退。
  const [loreIndex] = useState(() => { try { return localStorage.getItem('weijing.loreIndex') !== '0' } catch { return true } })
  // v251：长剧情「滑出窗口原文」按需召回的冷却账本（会话 id → 小段 key → 轮次），只在内存里。
  const evictedRecallLedgerRef = useRef(new Map<string, Record<string, number>>())
  // v432：客串记忆按需召回的冷却账本（会话 id|说话人 id → 小段 key → 轮次），只在内存里。
  const cameoRecallLedgerRef = useRef(new Map<string, Record<string, number>>())
  const cameoMemoryRunsRef = useRef(new Set<string>())
  const [maxTokens, setMaxTokens] = useState(() => read('weijing.maxTokens', 8000))
  const [streaming, setStreaming] = useState(() => read('weijing.streaming', true))
  const [chatLayout, setChatLayout] = useState<'bubble' | 'flat'>(() => read('weijing.chatLayout', 'bubble'))
  // v198 剧情美化卡（全局，默认关）：开着时单人剧情和普通群聊每条回复末尾输出 <film> 块。
  const [filmCardEnabled, setFilmCardEnabled] = useState<boolean>(() => read('weijing.filmCard', false))
  // v501 状态栏主题：card = 角色卡原样（默认），koi = 睡莲游鲤（湖面锦鲤）。
  const [statusTheme, setStatusTheme] = useState<StatusThemeId>(() => normalizeStatusTheme(read<unknown>('weijing.statusTheme', 'card')))
  const [uiFontScale, setUiFontScale] = useState(() => read('weijing.uiFontScale', 90))
  const [uiFontWeight, setUiFontWeight] = useState(() => read('weijing.uiFontWeight', 500))
  const [chatFontSize, setChatFontSizeRaw] = useState(() => normalizeChatFontSize(read<unknown>('weijing.chatFontSize', 16)))
  const setChatFontSize = (value: number) => setChatFontSizeRaw(normalizeChatFontSize(value))
  const [chatTextColor, setChatTextColor] = useState(() => read('weijing.chatTextColor', '#4e4852'))
  const [chatNarrationColor, setChatNarrationColor] = useState(() => read('weijing.chatNarrationColor', '#7f7089'))
  const [chatQuoteColor, setChatQuoteColor] = useState(() => { const saved = read('weijing.chatQuoteColor', '#7b4d67'); return ['#a0656d','#56626d','#2a5270'].includes(saved.toLowerCase()) ? '#3a6482' : saved })
  const [chatBaseColor, setChatBaseColor] = useState(() => read('weijing.chatBaseColor', '#f5f1f8'))
  const [chatTheme, setChatTheme] = useState<ChatThemeMode>(() => read('weijing.chatTheme', 'mist'))
  const [chatBackgroundFrost, setChatBackgroundFrost] = useState(() => read('weijing.chatBackgroundFrost', .72))
  const [chatWallpapers, setChatWallpapers] = useState<ChatWallpapers>(() => normalizeWallpapers(read(WALLPAPERS_KEY, undefined)))
  const [wallpaperUploads, setWallpaperUploads] = useState<Record<string, { busy: boolean; message: string }>>({})
  const [wallpaperStorageError, setWallpaperStorageError] = useState('')
  const [wallpaperHydrationReady, setWallpaperHydrationReady] = useState(false)
  const wallpaperUploadTickets = useRef(new WallpaperUploadTickets())
  const legacyWallpaperClearedRef = useRef(false)
  const [petEnabled, setPetEnabled] = useState(() => read('weijing.petEnabled', true))
  const [petVariant, setPetVariant] = useState<PetVariant>(() => read('weijing.petVariant', 'bird'))
  const [petPosition, setPetPosition] = useState<{ x: number; y: number }>(() => read('weijing.petPosition', { x: .86, y: .7 }))
  const [customThemes, setCustomThemes] = useState<ChatThemePreset[]>(() => read('weijing.customThemes', []))
  // The global theme keys hold the user's default (unbound) theme. A chat bound to a
  // preset only overrides it while that chat is open; leaving it restores the default.
  const unboundThemeRef = useRef<Omit<ChatThemePreset, 'id' | 'name' | 'custom'> | null>(null)
  const themeBoundRef = useRef(false)
  // The last theme picked in the library. Chats that never had a theme of their own
  // (new chats, other characters) use it, wallpaper included, instead of 默认.
  const [defaultThemePresetId, setDefaultThemePresetId] = useState<string>(() => read('weijing.defaultThemePresetId', ''))
  const [globalMemoryApi, setGlobalMemoryApi] = useState<ApiConfig>(() => read('weijing.globalMemoryApi', { baseUrl: 'https://api.openai.com/v1', apiKey: '', modelName: 'gpt-4.1-mini' }))
  const [memoryConfigs, setMemoryConfigs] = useState<MemoryConfigMap>(() => migrateMemoryConfigs(read('weijing.memoryConfigs', { [demoCharacter.id]: defaultMemoryConfig() })))
  const [memoryEntries, setMemoryEntries] = useState<MemoryEntryMap>(() => read('weijing.memoryEntries', { [demoCharacter.id]: [] }))
  const [memoryState, setMemoryState] = useState<'idle' | 'summarizing' | 'ok' | 'error'>('idle')
  const [memoryError, setMemoryError] = useState('')
  const [memoryApiKeyVisible, setMemoryApiKeyVisible] = useState(false)
  const [autoCharacterMemoryNotice, setAutoCharacterMemoryNotice] = useState<{ characterId: string; text: string } | null>(null)
  const [cardManagerCharacterId, setCardManagerCharacterId] = useState('')
  const [importState, setImportState] = useState<'idle' | 'reading' | 'error'>('idle')
  const [importError, setImportError] = useState('')
  const [pendingImport, setPendingImport] = useState<Character | null>(null)
  const [newConversationSourceId, setNewConversationSourceId] = useState<string | null>(null)
  const [chatJump, setChatJump] = useState({ up: false, down: false, visible: false })
  const [composerExpanded, setComposerExpanded] = useState(false)
  const updatePlotImageGeneration = (patch: Partial<PlotImageGenerationConfig>) => setPlotImageGeneration((current) => {
    const next = { ...current, ...patch }
    savePlotImageGenerationConfig(next)
    return next
  })
  const [composerCanExpand, setComposerCanExpand] = useState(false)
  const [persistenceReady, setPersistenceReady] = useState(false)
  // v388：工坊「更新原卡」曾把开场白清空——从这张卡的单聊第一条消息里找回（只修开场白为空的卡）
  const greetingRecoveryRanRef = useRef(false)
  useEffect(() => {
    if (!persistenceReady || greetingRecoveryRanRef.current) return
    greetingRecoveryRanRef.current = true
    const pool = [...conversations, ...conversationTrash.map((entry) => entry.conversation)]
    const { characters: fixed, restored } = recoverGreetingsFromConversations(characters, pool)
    if (!restored.length) return
    setCharacters(fixed)
    window.setTimeout(() => window.alert(`已从聊天记录找回开场白：${restored.join('、')}`), 300)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistenceReady])
  // v500：v498 粘贴表情把 ≤1MB 原动图存在每条消息里（sticker.anim），整份聊天记录每次写库都拖着它们 → 卡。
  // 启动读完库后搬到 weijing.stickerAnims（存好了才把消息里的换成 animRef；没存进去就原样不动）。只跑一次。
  const inlineAnimMoveRanRef = useRef(false)
  useEffect(() => {
    if (!persistenceReady || inlineAnimMoveRanRef.current) return
    inlineAnimMoveRanRef.current = true
    const found = extractInlineAnims(conversationsRef.current)
    if (!found.moved) return
    void putStickerAnims(found.anims).then((ok) => {
      if (!ok) return
      setConversations((current) => extractInlineAnims(current).conversations)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistenceReady])
  // v390：删卡后留在群聊里的幕后手记/对话记忆，导入同名新卡后自动改挂过去（只有一张同名卡时）。
  useEffect(() => {
    if (!persistenceReady) return
    const { conversations: healed, moved, links } = healOrphanCharacterData(conversations, characters)
    if (!moved) return
    setConversations(healed)
    setStoryProjects((current) => relinkStoryProjects(current, links))
    window.setTimeout(() => window.alert(`已把旧卡留下的对话、幕后手记和记忆接到新卡上（${moved} 段）。`), 400)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistenceReady, characters])
  const [storageUsage, setStorageUsage] = useState('正在计算…')
  const [appDataUsage, setAppDataUsage] = useState('点「计算」查看')
  const [compressingContext, setCompressingContext] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const conversationTxtInputRef = useRef<HTMLInputElement>(null)
  const phoneCanvasRef = useRef<HTMLElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  // v421 按住说话：松手把字接进输入框，可以改了再发
  const phoneDictation = usePhoneDictation({
    onText: (text) => { setDraft((current) => joinDictation(current, text)); setPhoneHoldTalk(false); window.requestAnimationFrame(() => composerRef.current?.focus()) },
    onTap: () => { setPhoneEmojiOpen(false); composerRef.current?.focus() },
    onFail: (message) => flashPhoneToast(message, 3600),
  })
  const composerDockRef = useRef<HTMLDivElement>(null)
  const expandedComposerRef = useRef<HTMLTextAreaElement>(null)
  const messageListRef = useRef<HTMLDivElement>(null)
  const messageListLayoutMarkerRef = useRef<HTMLDivElement>(null)
  const scrollUiFrameRef = useRef<number | null>(null)
  // Keeps the chat on its newest message while the iOS keyboard opens/closes and
  // index.html shrinks/grows the app to the visible area (only if it was at the bottom).
  const [keyboardScrollPin] = useState(() => createKeyboardScrollPin(() => messageListRef.current, {
    now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
    requestAnimationFrame: (callback) => window.requestAnimationFrame(callback),
    setTimeout: (callback, ms) => window.setTimeout(callback, ms),
  }))
  const chatJumpHideTimerRef = useRef<number | null>(null)
  const chatScrollSnapshotsRef = useRef(new Map<string, ChatScrollSnapshot>())
  const pendingChatScrollRestoreRef = useRef<string | null>(null)
  // Render window per chat (first rendered message id; absent/null = newest 60).
  const [chatWindowAnchors, setChatWindowAnchors] = useState<Record<string, number | null>>({})
  const pendingChatPrependRef = useRef<{ key: string; height: number; top: number } | null>(null)
  // Context compression (manual button and automatic background run) never runs twice at once per chat.
  const contextCompressionRunningRef = useRef(new Set<string>())
  const autoCompressionFailuresRef = useRef(new Map<string, number>())
  const pendingChatLatestScrollRef = useRef<string | null>(null)
  const phaseStartedAtRef = useRef(new Map<string, number>())
  // While her finger is on the list (and briefly after, for momentum) no
  // programmatic scroll may move it.
  const chatTouchUntilRef = useRef(0)
  const conversationMemoryMigrationRunningRef = useRef(false)
  const generationControllers = useRef(new Map<string, AbortController>())
  /** v493 正在回复的渠道（peekChannelKey → 几条在跑）：查手机等它们回完再请求，不加并发。 */
  const busyChannelsRef = useRef(new Map<string, number>())
  const peekInflightRef = useRef(new Set<string>())
  const senseRuntimeRef = useRef<SenseInteractionRuntime | null>(null)
  const senseReactionRef = useRef({ lastReactionAt: 0, replyBusy: false })
  const generationRollbacks = useRef(new Map<string, { controller: AbortController; conversation: Conversation }>())
  const conversationsRef = useRef(conversations)
  conversationsRef.current = conversations
  const apiChannelsRef = useRef(apiChannels)
  apiChannelsRef.current = apiChannels
  const wallpaperStartupRef = useRef({ characters, conversations, activeConversationId, activeId, chatBackgroundFrost })
  const memoryRunsRef = useRef(new Map<string, AbortController>())
  const conversationStopRevisions = useRef(new Map<string, number>())
  const continuityRunningProjectIds = useRef(new Set<string>())

  const explicitConversation = conversations.find((item) => item.id === activeConversationId)
  const groupLeadId = explicitConversation?.kind === 'group' ? explicitConversation.participantIds?.[0] : undefined
  const activeCharacter = characters.find((item) => item.id === (groupLeadId || activeId)) || characters[0] || demoCharacter
  const api = apiChannels.find((item) => item.id === activeApiId) || apiChannels[0]
  const conversationApiFor = (conversation: Conversation, characterId: string, fallback = api): ApiChannel => {
    // v432：客串者默认跟主角同一个渠道/模型；她给他单独选了就用他自己的。
    const cameo = cameoOf(conversation, characterId)
    if (cameo) {
      const mainChannel = resolveApiChannel(apiChannels, fallback, conversation.participantApiIds?.[conversation.characterId], conversation.participantModelNames?.[conversation.characterId])
      return cameo.apiChannelId ? resolveApiChannel(apiChannels, mainChannel, cameo.apiChannelId, cameo.modelName) : mainChannel
    }
    return resolveApiChannel(
      apiChannels,
      fallback,
      conversation.participantApiIds?.[characterId],
      conversation.participantModelNames?.[characterId],
    )
  }
  const activeConversation = (explicitConversation?.kind === 'group' ? explicitConversation : conversations.find((item) => item.id === activeConversationId && item.characterId === activeCharacter.id))
    || conversations.filter((item) => !item.phone && item.characterId === activeCharacter.id).sort((a, b) => b.updatedAt - a.updatedAt)[0]
  // v318：感知运行时只建一次；事件按当前页面分流（主聊天 / 人格窗口），用 ref 读最新状态，避免闭包拿到旧页面。
  const senseRouteRef = useRef({ page, activeConversationId, activeCharacter, api })
  senseRouteRef.current = { page, activeConversationId, activeCharacter, api }
  const ensureSenseRuntime = () => {
    if (!senseRuntimeRef.current) senseRuntimeRef.current = new SenseInteractionRuntime({
      getTouchElement: () => document.documentElement,
      onPermissionError: (failedKind, message) => setSenseSettings((current) => ({ ...current, [failedKind]: false, permissionMessage: message } as SenseSettings)),
      onEnabled: () => setSenseSettings((current) => 'permissionMessage' in current ? stripSenseNotice(current) : current),
      onBundle: (bundle: SensorEventBundle) => {
        const route = senseRouteRef.current
        if (route.page === 'persona-window') { window.dispatchEvent(new CustomEvent<SensorEventBundle>(PERSONA_SENSE_EVENT, { detail: bundle })); return }
        const conversation = conversationsRef.current.find((item) => item.id === route.activeConversationId)
        if (!conversation || route.page !== 'chat' || conversation.phone || conversation.kind === 'group' || conversation.directorCharacterId || conversation.personaId) return
        senseReactionRef.current.replyBusy = generationControllers.current.has(conversation.id)
        if (!acceptSensorBundle(bundle, senseReactionRef.current)) return
        const prompt = sensorEventPrompt(bundle)
        const event: Message = { id: nextMessageId(conversation.messages), role: 'user', text: prompt, sensorEvent: { events: bundle.events, label: bundle.events.map((item) => labelForEvent(item)).join('、') } }
        const nextMessages = [...conversation.messages, event]
        setConversations((current) => current.map((item) => item.id === conversation.id ? { ...item, messages: nextMessages, updatedAt: Date.now() } : item))
        void generateAssistant(conversation, nextMessages, route.activeCharacter, route.api, { sensorPrompt: prompt })
      },
    })
    return senseRuntimeRef.current
  }
  const setSenseKind = async (kind: keyof Omit<SenseSettings, 'enabled'>, on: boolean) => {
    setSenseSettings((current) => ({ ...current, enabled: on ? true : current.enabled, [kind]: on }))
    if (!on) { senseRuntimeRef.current?.disable(kind); return }
    try { await ensureSenseRuntime().set(kind, true) } catch { setSenseSettings((current) => ({ ...current, [kind]: false })) }
  }
  // v318：重开 App 后按保存的开关接回（吹气/摇晃在第一次点屏幕时真正开始）。
  useEffect(() => {
    const saved = read<SenseSettings>('weijing.senseInteraction', DEFAULT_SENSE_SETTINGS)
    if (!saved.enabled) return
    const timer = window.setTimeout(() => { for (const kind of ['blow', 'shake', 'rotation', 'longPress'] as const) if (saved[kind]) void ensureSenseRuntime().restore(kind) }, 1500)
    return () => window.clearTimeout(timer)
  }, [])
  useEffect(() => { senseReactionRef.current.replyBusy = Boolean(activeConversation && generatingIds.includes(activeConversation.id)) }, [activeConversation?.id, generatingIds])
  useEffect(() => { if (!senseSettings.enabled) senseRuntimeRef.current?.pause(); else if (document.hidden || (page !== 'chat' && page !== 'persona-window') || (page === 'chat' && (activeConversation?.phone || activeConversation?.kind === 'group'))) senseRuntimeRef.current?.pause(); else void senseRuntimeRef.current?.resume() }, [senseSettings.enabled, page, activeConversation?.id, activeConversation?.phone, activeConversation?.kind])
  useEffect(() => () => { senseRuntimeRef.current?.dispose(); senseRuntimeRef.current = null }, [])
  useEffect(() => {
    const onVisible = () => { if (document.hidden) senseRuntimeRef.current?.pause(); else if (senseSettings.enabled && (senseRouteRef.current.page === 'chat' || senseRouteRef.current.page === 'persona-window')) void senseRuntimeRef.current?.resume() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [senseSettings.enabled])
  // A story conversation's own theme and persona apply only inside that chat (and the
  // chat-settings pages opened from it). Home, 小手机, the forum and global settings use
  // the user's default theme and global identity. Older installs without a stored
  // default get one computed once at startup (see the durable-load effect), so the
  // default no longer follows whichever conversation was updated last.
  const chatScoped = isChatScoped(page, history)
  const scopedConversation = chatScoped ? activeConversation : undefined
  const effectiveThemeId = pickThemeId(chatScoped, activeConversation, defaultThemePresetId)
  // Which theme the library marks as in use: the chat's own pick inside a chat, the default elsewhere.
  const themeMarkId = scopedConversation ? scopedConversation.themePresetId : defaultThemePresetId
  const wallpaperKey = effectiveThemeId ? themeWallpaperKey(effectiveThemeId) : wallpaperScopeKey(activeConversation, activeCharacter.id)
  const currentWallpaper = normalizeWallpaper(themeWallpaperWithFallback(chatWallpapers, wallpaperKey), chatBaseColor)
  const personaAppearanceScope = usePersonaAppearanceScope(characters)
  const visiblePersona = page === 'persona-window' ? personaAppearanceScope : undefined
  const personaDefaults = { theme: { id: effectiveThemeId, name: [...builtInThemes, ...customThemes].find((item) => item.id === effectiveThemeId)?.name || '应用默认', mode: chatTheme, baseColor: chatBaseColor, textColor: chatTextColor, narrationColor: chatNarrationColor, quoteColor: chatQuoteColor, frost: chatBackgroundFrost }, fontSize: chatFontSize, uiScale: uiFontScale, uiWeight: uiFontWeight, baseColor: chatBaseColor, textColor: chatTextColor, narrationColor: chatNarrationColor, quoteColor: chatQuoteColor }
  const resolvedAppearance = resolvePersonaAppearance(visiblePersona?.appearance, personaDefaults)
  // v289：浅灰信笺对白从玫瑰红改成墨灰蓝；旧存档里的 #a0656d 也跟着换。
  const displayAppearance = ['#a0656d','#56626d','#2a5270'].includes(resolvedAppearance.quoteColor?.toLowerCase() ?? '') ? { ...resolvedAppearance, quoteColor: '#3a6482' } : resolvedAppearance
  const displayAvatar = visiblePersona ? characters.find((item) => item.id === visiblePersona.characterId)?.avatar : activeCharacter.avatar
  const displayWallpaper = visiblePersona ? personaWallpaper(chatWallpapers, visiblePersona.id, displayAppearance.theme.id, displayAppearance.baseColor, visiblePersona.characterId) : currentWallpaper
  const wallpaperEditKey = visiblePersona ? personaWallpaperKey(visiblePersona.id, displayAppearance.theme.id) : wallpaperKey
  // globalIdentity: home, 小手机 lists, forum, background ticks. identityFor(conversation):
  // inside one conversation (its bound persona, else global). identity: whatever the
  // current page is about — the open chat's persona on chat pages, global elsewhere.
  const globalIdentity = pickGlobalIdentity(identities, activePersonaId)
  // 小手机（群聊、私聊、论坛、商店、礼物、戏外手记）用小手机自己的身份（v208）：没填就用身份库的基础身份，
  // 不再跟着当前剧情/全局选中的女主身份走。
  const phoneIdentity = resolvePhoneIdentity(phoneIdentitySetting, identities)
  // 人格窗口（独立窗口）也是戏外：和小手机用同一个「我」（v274），不跟长剧情里选的身份切换。
  const identityFor = (conversation: Conversation | undefined) => conversation?.phone ? phoneIdentity : pickIdentity(conversation, identities, activePersonaId)
  // v365：人格级通道摘要（打通三处）——给某一处拼另外两处的私下记忆；调用方用 exclude 划掉
  // 这一处自己已经带了的来源（小手机已有 persona note 与 DM 手记、幕后手记已有窗口记忆），不重复发。
  const channelDigestFor = (personaId: string, exclude: Parameters<typeof buildPersonaChannelDigest>[2]) => buildPersonaChannelDigest(personaId, {
    personas: getPersonaState().personas.map((item) => ({ id: item.characterId, name: characters.find((entry) => entry.id === item.characterId)?.name || '', memories: item.memories })),
    conversations, memoryEntries, phoneDiary: readPhoneDiary(),
  }, exclude)
  // v365：第 3 条纠正连锁——只有小手机对话的记忆属于戏外人格通道；长剧情记忆是戏里的，不连锁。
  const cascadePhoneChange = (entry: MemoryEntry, changedText: string, deleted = false) => {
    if (!activeConversation?.phone) return
    applyChannelCorrection(activeCharacter.id, { text: changedText, deleted, source: 'phone', sourceRef: `${activeConversation.id}:${entry.id}` }, collectPersonaChannelEntries(activeCharacter.id, {
      personas: getPersonaState().personas.map((item) => ({ id: item.characterId, name: characters.find((entry) => entry.id === item.characterId)?.name || '', memories: item.memories })),
      conversations, memoryEntries, phoneDiary: readPhoneDiary(),
    }))
  }
  // v365：删一篇幕后手记，独立窗口/小手机里对不上的旧版只记待确认。
  const cascadeBackstageDelete = (note: BackstageNote) => {
    applyChannelCorrection(note.characterId, { text: note.text, deleted: true, source: 'backstage', sourceRef: note.id }, collectPersonaChannelEntries(note.characterId, {
      personas: getPersonaState().personas.map((item) => ({ id: item.characterId, name: characters.find((entry) => entry.id === item.characterId)?.name || '', memories: item.memories })),
      conversations, memoryEntries, phoneDiary: readPhoneDiary(),
    }))
  }
  const identity = chatScoped ? identityFor(activeConversation) : globalIdentity
  const sourceGroupConversation = conversations.find((item) => item.id === newConversationSourceId && item.kind === 'group')
  const groupGreetingCharacters = (sourceGroupConversation?.participantIds || groupDraft.participantIds).map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]
  const groupGreetingUserName = newConversationSourceId ? identity.name : (identities.find((item) => item.id === activePersonaId) || identity).name
  const directorEditorSourceIds = directorEditorTarget === 'draft'
    ? groupDraft.participantIds
    : (activeConversation?.kind === 'group' ? activeConversation.participantIds || [] : activeConversation ? [activeConversation.characterId] : [])
  const directorEditorSourceCharacters = directorEditorSourceIds
    .filter((id) => id !== activeConversation?.directorCharacterId)
    .map((id) => characters.find((item) => item.id === id))
    .filter(Boolean) as Character[]
  const directorEditorChannelId = directorEditorTarget === 'draft'
    ? groupDirectorDraft.apiId
    : activeConversation?.directorCharacterId ? activeConversation.participantApiIds?.[activeConversation.directorCharacterId] || activeConversation.directorConfig?.apiId : api.id
  const directorEditorBaseApi = apiChannels.find((channel) => channel.id === directorEditorChannelId) || api
  const directorEditorModelName = directorEditorTarget === 'draft'
    ? groupDirectorDraft.modelName || directorEditorBaseApi.modelName
    : directorEditorTarget === 'conversation' && activeConversation?.directorCharacterId
      ? activeConversation.participantModelNames?.[activeConversation.directorCharacterId] || activeConversation.directorConfig?.modelName || directorEditorBaseApi.modelName
      : directorEditorBaseApi.modelName
  const directorEditorApi = withApiModel(directorEditorBaseApi, directorEditorModelName)
  const fallbackMessages = useMemo(() => [{ id: 1, role: 'assistant' as const, text: activeCharacter.greeting }], [activeCharacter.greeting])
  const messages = activeConversation?.messages || fallbackMessages
  // v454 进到正在演小剧场的群：自动打开小剧场窗口（这场点过 ✕ 就不再自动弹，横幅 / 卡片点了才开）。
  const activeTheaterId = page === 'chat' && activeConversation?.phone && !activeConversation.phone.dm ? readPhoneTheater(activeConversation.phone.theater)?.id || '' : ''
  useEffect(() => {
    if (!activeTheaterId || !activeConversation || stageMinimizedRef.current.has(activeTheaterId)) return
    const conversationId = activeConversation.id
    setStageView((current) => current?.theaterId === activeTheaterId ? current : { conversationId, theaterId: activeTheaterId })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTheaterId])
  // v455 打开窗口时场景栏还空着（包括 v453/v454 开演、一直没写【场景】的那场）：先按背景猜一份补上。
  const stageTheaterId = stageView?.theaterId || ''
  useEffect(() => {
    if (!stageView) return
    const live = readPhoneTheater(conversationsRef.current.find((item) => item.id === stageView.conversationId)?.phone?.theater)
    if (!live || live.id !== stageView.theaterId) return
    const next = fillTheaterSceneGuess(live)
    if (next !== live) patchPhoneConversation(stageView.conversationId, (item) => readPhoneTheater(item.phone?.theater)?.id === live.id ? { ...item, phone: { ...item.phone!, theater: fillTheaterSceneGuess(readPhoneTheater(item.phone?.theater)!) } } : item)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageTheaterId])
  const characterForMessage = (message: Message, conversation = activeConversation) => characters.find((character) => character.id === message.characterId)
    || conversation?.archivedCharacters?.[message.characterId || '']
    || activeCharacter
  const messageCharacterName = (message: Message, conversation = activeConversation) => characterForMessage(message, conversation).name
  const conversationStats = countConversationStats(messages)
  const chatScrollKey = activeConversation?.id || `character:${activeCharacter.id}`
  const chatWindowStart = resolveChatWindowStart(messages, chatWindowAnchors[chatScrollKey])
  const earlierChatCount = earlierChatMessageCount(chatWindowStart)
  const renderedChatMessages = chatWindowStart > 0 ? messages.slice(chatWindowStart) : messages
  const contextSummaryBoundary = activeConversation?.contextSummary && (activeConversation.contextSummaryRevision || 0) === (activeConversation.historyRevision || 0)
    ? Math.min(messages.length, Math.max(0, Math.floor(activeConversation.compressedUntil || 0)))
    : 0
  const rememberChatScroll = (conversationKey = chatScrollKey) => {
    const list = messageListRef.current
    // v189：页面切走时列表已经被收起/卸载（高度 0、scrollTop 0），这时记下来会把她送回最顶端
    if (!list || !list.isConnected || list.clientHeight === 0) return
    const distanceToBottom = Math.max(0, list.scrollHeight - list.scrollTop - list.clientHeight)
    chatScrollSnapshotsRef.current.set(conversationKey, {
      top: Math.max(0, list.scrollTop),
      stickToBottom: distanceToBottom <= 96,
    })
  }
  const applyChatScrollSnapshot = (list: HTMLDivElement, conversationKey: string) => {
    const snapshot = chatScrollSnapshotsRef.current.get(conversationKey)
    const maxScrollTop = Math.max(0, list.scrollHeight - list.clientHeight)
    const target = resolveChatScrollTarget(snapshot, maxScrollTop)
    list.scrollTop = target
    return target
  }
  const scrollChatToLatest = (list: HTMLDivElement) => {
    // v355：对齐的是列表最末的垫子（.message-list-tail），不是它前面的 marker——
    // 以前把 marker 的底对齐到列表底，最后几行正好落在输入框后面（“输入框压字”）。
    const marker = list.querySelector<HTMLElement>('.message-list-tail') || messageListLayoutMarkerRef.current
    // Use the physical end marker as well as scrollTop. On mobile Safari a flex
    // scroller can report its old extent for a frame after rich content mounts.
    // scrollIntoView asks the browser to find the actual scroll parent instead.
    marker?.scrollIntoView({ block: 'end', inline: 'nearest', behavior: 'auto' })
    const target = Math.max(0, list.scrollHeight - list.clientHeight)
    list.scrollTo({ top: target, left: 0, behavior: 'auto' })
    list.scrollTop = target
    marker?.scrollIntoView({ block: 'end', inline: 'nearest', behavior: 'auto' })
    return target
  }
  const requestChatLatestScroll = (conversationKey: string) => {
    pendingChatLatestScrollRef.current = conversationKey
    chatScrollSnapshotsRef.current.set(conversationKey, {
      top: Math.max(0, messageListRef.current?.scrollTop || 0),
      stickToBottom: true,
    })
  }
  const memoryConfigFor = (characterId: string) => {
    const config = memoryConfigs[characterId] || defaultMemoryConfig()
    const selectedApi = config.useGlobalApi === false ? config.api : globalMemoryApi
    // A separate memory channel is optional. On fresh installs it is empty,
    // while the active chat channel is already fully configured; use that
    // channel rather than making long memory appear broken out of the box.
    const fallbackApi = isApiChannelComplete(api) ? api : selectedApi
    return { ...config, api: isApiChannelComplete(selectedApi) ? selectedApi : fallbackApi }
  }
  const currentMemoryConfig = memoryConfigs[activeCharacter.id] || defaultMemoryConfig()
  const selectedMemoryApi = currentMemoryConfig.useGlobalApi === false ? currentMemoryConfig.api : globalMemoryApi
  const currentMemoryApi = isApiChannelComplete(selectedMemoryApi) || !isApiChannelComplete(api) ? selectedMemoryApi : api
  const memoryUsesChatFallback = !isApiChannelComplete(selectedMemoryApi) && isApiChannelComplete(api)
  const activeHistoryRevision = activeConversation?.historyRevision || 0
  const currentMemories = memoriesForConversation(memoryEntries, activeConversation?.id, activeCharacter.id, activeHistoryRevision) as MemoryEntry[]
  const archivedMemories = archivedMemoriesForConversation(memoryEntries, activeConversation?.id, activeCharacter.id, activeHistoryRevision) as MemoryEntry[]
  const updateCurrentMemories = (transform: (entries: MemoryEntry[]) => MemoryEntry[]) => setMemoryEntries((current) => {
    const entries = memoriesForConversation(current, activeConversation?.id, activeCharacter.id, activeHistoryRevision) as MemoryEntry[]
    return replaceConversationMemories(current, activeConversation?.id, activeCharacter.id, activeHistoryRevision, transform(entries)) as MemoryEntryMap
  })
  // v408 记忆健康「清理重复 / 孤儿」：清理前存一份快照（内存 + IndexedDB），可撤销。
  const [memoryCleanupUndo, setMemoryCleanupUndo] = useState<MemoryCleanupSnapshot | null>(null)
  const memoryCleanupLoaded = useRef(false)
  useEffect(() => {
    if (memoryCleanupLoaded.current || (page !== 'memory-list' && page !== 'persona-window')) return
    memoryCleanupLoaded.current = true
    void durableGet<MemoryCleanupSnapshot>(MEMORY_CLEANUP_SNAPSHOT_KEY).then((saved) => {
      if (saved && typeof saved.at === 'number' && Date.now() - saved.at < 3 * 24 * 3600 * 1000) setMemoryCleanupUndo((current) => current || saved)
    }).catch(() => undefined)
  }, [page])
  const saveMemoryCleanupSnapshot = (kind: MemoryCleanupSnapshot['kind'], count: number) => {
    const snapshot: MemoryCleanupSnapshot = { at: Date.now(), kind, count, memoryEntries, personaMemories: Object.fromEntries(getPersonaState().personas.map((persona) => [persona.id, persona.memories])) }
    setMemoryCleanupUndo(snapshot)
    void durableSet(MEMORY_CLEANUP_SNAPSHOT_KEY, snapshot).catch((error) => console.error('记忆清理快照保存失败', error))
  }
  const cleanDuplicateMemories = () => {
    const personas = getPersonaState().personas
    const long = dedupeLongMemoryMap(memoryEntries)
    const personaPlans = new Map(personas.map((persona) => [persona.id, { source: persona.memories, plan: dedupePersonaMemories(persona.memories) }]))
    const personaRemoved = [...personaPlans.values()].reduce((sum, item) => sum + item.plan.removed, 0)
    const total = long.removed + personaRemoved
    if (!total) return 0
    saveMemoryCleanupSnapshot('duplicate', total)
    if (long.removed) setMemoryEntries(long.map as MemoryEntryMap)
    if (personaRemoved) setPersonaState((current) => ({ ...current, personas: current.personas.map((persona) => {
      const item = personaPlans.get(persona.id)
      return item?.plan.removed && persona.memories === item.source ? { ...persona, memories: item.plan.entries } : persona
    }) }))
    return total
  }
  const cleanOrphanMemories = () => {
    const keys = orphanMemoryKeys(memoryEntries, new Set(conversations.map((item) => item.id)), new Set(characters.map((item) => item.id)))
    const count = keys.reduce((sum, key) => sum + (memoryEntries[key]?.length || 0), 0)
    if (!count) return 0
    if (!window.confirm(`清理 ${count} 条孤儿记忆？\n\n它们所属的对话已经不在了（回收站里的对话自带一份记忆，不受影响）。清理前会存快照，可以撤销。`)) return -1
    saveMemoryCleanupSnapshot('orphan', count)
    setMemoryEntries((current) => { const next = { ...current }; keys.forEach((key) => delete next[key]); return next })
    return count
  }
  const undoMemoryCleanup = () => {
    const snapshot = memoryCleanupUndo
    if (!snapshot) return
    // 恢复快照里的全部条目，清理之后新记下的也留着。
    setMemoryEntries((current) => {
      const next: MemoryEntryMap = { ...current }
      for (const [key, list] of Object.entries(snapshot.memoryEntries)) {
        const ids = new Set(list.map((entry) => entry.id))
        next[key] = [...list, ...(current[key] || []).filter((entry) => !ids.has(entry.id))]
      }
      return next
    })
    setPersonaState((current) => ({ ...current, personas: current.personas.map((persona) => {
      const saved = snapshot.personaMemories[persona.id]
      if (!saved) return persona
      const ids = new Set(saved.map((entry) => entry.id))
      return { ...persona, memories: [...saved, ...persona.memories.filter((entry) => !ids.has(entry.id))] }
    }) }))
    setMemoryCleanupUndo(null)
    void durableSet(MEMORY_CLEANUP_SNAPSHOT_KEY, null).catch(() => undefined)
  }
  const memoryCleanupControls: MemoryCleanupControls = {
    cleanDuplicates: cleanDuplicateMemories,
    cleanOrphans: cleanOrphanMemories,
    ...(memoryCleanupUndo ? { undo: { count: memoryCleanupUndo.count, label: memoryCleanupUndo.kind === 'orphan' ? '孤儿清理' : '清理重复', onUndo: undoMemoryCleanup } } : {}),
  }
  const isMemoryFixedToCharacter = (entry: MemoryEntry) => {
    const content = characterMemoryEntryFromConversation(entry).content.trim()
    return memoriesForConversationCharacter(activeConversation, activeCharacter).some((item) => item.sourceMemoryId === entry.id || (content && item.content.trim() === content))
  }
  const promoteMemoryToCharacter = (entry: MemoryEntry) => {
    const fixed = characterMemoryEntryFromConversation(entry)
    if (!activeConversation) return
    setConversations((current) => current.map((conversation) => {
      if (conversation.id !== activeConversation.id) return conversation
      const existing = memoriesForConversationCharacter(conversation, activeCharacter)
      if (existing.some((item) => item.sourceMemoryId === entry.id || item.content.trim() === fixed.content.trim())) return conversation
      return setConversationCharacterMemories(conversation, activeCharacter.id, [...existing, fixed])
    }))
  }
  const restoreArchivedMemory = (entry: MemoryEntry) => setMemoryEntries((current) => {
    const key = activeConversation?.id || activeCharacter.id
    const source = current[key] || []
    if (entry.id && source.some((item) => item.historyRevision === activeHistoryRevision && item.restoredFromId === entry.id)) return current
    return { ...current, [key]: [...source, restoreMemoryToRevision(entry, activeHistoryRevision) as MemoryEntry] }
  })
  const runAutomaticContinuity = async (project: StoryProject) => {
    if (continuityRunningProjectIds.current.has(project.id)) return
    continuityRunningProjectIds.current.add(project.id)
    const checkpoint = captureAssistantMessageIds(project, conversations)
    const directorConversation = conversations.find((conversation) => project.conversationIds.includes(conversation.id) && conversation.directorCharacterId === project.directorCharacterId)
    const storyApi = project.directorCharacterId && directorConversation
      ? conversationApiFor(directorConversation, project.directorCharacterId, api)
      : api
    setStoryProjects((current) => current.map((item) => item.id === project.id ? { ...item, autoContinuity: { ...item.autoContinuity, lastSummary: '自动场记正在整理本轮进展…', lastError: undefined } } : item))
    try {
      if (!storyApi?.apiKey?.trim() || !storyApi.baseUrl?.trim() || !storyApi.modelName?.trim()) throw new Error('导演 API 尚未配置完整')
      const userName = identities.find((item) => item.id === project.personaId)?.name || identities[0]?.name || '用户'
      const projectCharacters = project.characterIds.filter((id) => id !== project.directorCharacterId).map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]
      const input = buildAutomaticContinuityInput({ project, characters: projectCharacters, conversations, userName })
      let response = ''
      await completeChat({
        api: storyApi,
        messages: [
          { role: 'system', content: '你是严谨的自动场记。只输出合法 JSON，不续写剧情，不替用户主角作决定，不把猜测或模型代写写成事实。' },
          { role: 'user', content: input },
        ],
        temperature: .1, topP: 1, maxTokens: 8000, streaming: false, signal: new AbortController().signal,
        onDelta: (delta) => { response += delta },
      })
      const result = parseAutomaticContinuityResponse(response, projectCharacters.map((character) => character.id))
      setStoryProjects((current) => current.map((item) => item.id === project.id ? {
        ...item,
        cockpit: mergeAutomaticContinuity(item.cockpit, result),
        autoContinuity: { ...item.autoContinuity, lastProcessedAssistantMessageIds: checkpoint, lastRunAt: Date.now(), lastError: undefined, lastSummary: result.changeSummary },
        updatedAt: Date.now(),
      } : item))
    } catch (error) {
      const message = error instanceof Error ? error.message : '自动场记更新失败'
      console.error('自动场记更新失败', error)
      // A failed run did not account for any dialogue. Keep the previous cursor so
      // the same messages are retried after the API or response format recovers.
      setStoryProjects((current) => current.map((item) => item.id === project.id ? { ...item, autoContinuity: { ...item.autoContinuity, lastRunAt: Date.now(), lastError: message, lastSummary: undefined } } : item))
    } finally {
      continuityRunningProjectIds.current.delete(project.id)
    }
  }
  const allThemes = [...builtInThemes, ...customThemes]
  const currentThemeSnapshot = () => ({ mode: chatTheme, baseColor: chatBaseColor, textColor: chatTextColor, narrationColor: chatNarrationColor, quoteColor: chatQuoteColor, frost: chatBackgroundFrost })
  const applyThemePreset = (preset: ChatThemePreset, bind = true) => {
    if (!themeBoundRef.current && !(bind && scopedConversation)) unboundThemeRef.current = currentThemeSnapshot()
    themeBoundRef.current = true
    setChatTheme(preset.mode); setChatBaseColor(preset.baseColor); setChatTextColor(preset.textColor)
    setChatNarrationColor(preset.narrationColor); setChatQuoteColor(preset.quoteColor)
    setChatBackgroundFrost(preset.frost)
    // v382：在某段聊天（长剧情/群聊）里选主题只绑给这段聊天，不再顺手改首页的大主题；
    // 只有从首页/全局「外观」选的才是惟境默认主题。她说在长剧情里换了玫瑰塔罗，回首页也跟着变了。
    if (bind && !scopedConversation) {
      // Choosing a theme in the global library is the user's new default: home, settings
      // and chats without their own theme keep it instead of snapping back to 默认.
      const nextDefault = { mode: preset.mode, baseColor: preset.baseColor, textColor: preset.textColor, narrationColor: preset.narrationColor, quoteColor: preset.quoteColor, frost: preset.frost }
      unboundThemeRef.current = nextDefault
      setDefaultThemePresetId(preset.id); write('weijing.defaultThemePresetId', preset.id)
      write('weijing.chatTheme', nextDefault.mode); write('weijing.chatBaseColor', nextDefault.baseColor); write('weijing.chatTextColor', nextDefault.textColor)
      write('weijing.chatNarrationColor', nextDefault.narrationColor); write('weijing.chatQuoteColor', nextDefault.quoteColor); write('weijing.chatBackgroundFrost', nextDefault.frost)
    }
    // From global settings (外观) a pick only sets the default; it binds to a chat only
    // when the theme page was opened from that chat.
    if (bind && scopedConversation) {
      write(conversationFrostKey(scopedConversation.id), preset.frost)
      setConversations((current) => current.map((item) => item.id === scopedConversation.id ? { ...item, themePresetId: preset.id, themeFrost: preset.frost } : item))
    }
  }
  const updateChatWallpaper = (patch: Partial<ChatWallpaper>) => {
    if (!wallpaperHydrationReady) return
    if ('source' in patch || 'image' in patch || 'enabled' in patch) {
      wallpaperUploadTickets.current.begin(wallpaperEditKey)
      setWallpaperUploads((current) => ({ ...current, [wallpaperEditKey]: { busy: false, message: '' } }))
    }
    setChatWallpapers((current) => ({ ...current, [wallpaperEditKey]: normalizeWallpaper({ ...displayWallpaper, ...patch }, displayAppearance.baseColor) }))
  }
  const resetChatWallpaper = () => {
    if (!wallpaperHydrationReady) return
    wallpaperUploadTickets.current.begin(wallpaperEditKey)
    setWallpaperUploads((current) => ({ ...current, [wallpaperEditKey]: { busy: false, message: '' } }))
    setChatWallpapers((current) => { const next = { ...current }; delete next[wallpaperEditKey]; return next })
  }
  const uploadChatWallpaper = async (file: File) => {
    if (!wallpaperHydrationReady) return
    // Capture before decoding: navigating to another chat must never redirect
    // an in-flight image to the newly selected character/group.
    const scope = wallpaperEditKey
    const themeColor = displayAppearance.baseColor
    const initialWallpaper = displayWallpaper
    const ticket = wallpaperUploadTickets.current.begin(scope)
    setWallpaperUploads((current) => ({ ...current, [scope]: { busy: true, message: '正在处理图片…' } }))
    try {
      const image = await readWallpaperImage(file)
      if (!wallpaperUploadTickets.current.isCurrent(scope, ticket)) return
      setChatWallpapers((current) => ({ ...current, [scope]: normalizeWallpaper({ ...normalizeWallpaper(current[scope] ?? initialWallpaper, themeColor), image, source: 'image', enabled: true }, themeColor) }))
      setWallpaperUploads((current) => ({ ...current, [scope]: { busy: false, message: '图片已载入，会自动保存到这份独立壁纸。' } }))
    } catch (error) {
      if (!wallpaperUploadTickets.current.isCurrent(scope, ticket)) return
      setWallpaperUploads((current) => ({ ...current, [scope]: { busy: false, message: error instanceof Error ? error.message : '图片处理失败，请重新选择。' } }))
    }
  }
  const duplicateCurrentTheme = () => {
    const preset: ChatThemePreset = { id: `theme-${Date.now()}`, name: `我的主题 ${customThemes.length + 1}`, mode: chatTheme, baseColor: chatBaseColor, textColor: chatTextColor, narrationColor: chatNarrationColor, quoteColor: chatQuoteColor, frost: chatBackgroundFrost, custom: true }
    // A copied theme starts with a copy of the wallpaper on screen, then diverges on its own.
    if (wallpaperHydrationReady && chatWallpapers[wallpaperKey]) setChatWallpapers((current) => ({ ...current, [themeWallpaperKey(preset.id)]: current[wallpaperKey] }))
    setCustomThemes((current) => [...current, preset]); applyThemePreset(preset)
  }
  const renameCustomTheme = (preset: ChatThemePreset) => {
    const name = window.prompt('给这个主题起个名字', preset.name)?.trim()
    if (name) setCustomThemes((current) => current.map((item) => item.id === preset.id ? { ...item, name } : item))
  }
  const deleteCustomTheme = (preset: ChatThemePreset) => {
    if (!window.confirm(`删除“${preset.name}”？`)) return
    setCustomThemes((current) => current.filter((item) => item.id !== preset.id))
    if (wallpaperHydrationReady) setChatWallpapers((current) => { const next = { ...current }; delete next[themeWallpaperKey(preset.id)]; return next })
    if (scopedConversation?.themePresetId === preset.id || defaultThemePresetId === preset.id) applyThemePreset(builtInThemes[0])
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([
      durableGet<Partial<Character>[]>('weijing.characters'), durableGet<Conversation[]>('weijing.conversations'),
      durableGet<UserIdentity[]>('weijing.identities'), durableGet<UserIdentity>('weijing.identity'), durableGet<MemoryConfigMap>('weijing.memoryConfigs'), durableGet<MemoryEntryMap>('weijing.memoryEntries'), durableGet<string>('weijing.chatBackground'), durableGet<ApiConfig>('weijing.globalMemoryApi'), durableGet<StoryProject[]>('weijing.storyProjects'), durableGet<PlotTemplate[]>('weijing.plotTemplates'), durableGet<ChatWallpapers>(WALLPAPERS_KEY), durableGet<ConversationTrashEntry<MemoryEntry>[]>('weijing.conversationTrash'),
    ]).then(([storedCharacters, storedConversations, storedIdentities, storedIdentity, storedConfigs, storedEntries, storedBackground, storedGlobalMemoryApi, storedStoryProjects, storedPlotTemplates, storedWallpapers, storedTrash]) => {
      if (cancelled) return
      if (storedCharacters) { const loaded = storedCharacters.map(normalizeStoredCharacter); markDurableClean('weijing.characters', loaded); setCharacters(loaded) }
      if (storedConversations) {
        const persistedCharacters = (storedCharacters?.length ? storedCharacters : read<Partial<Character>[]>('weijing.characters', [demoCharacter])).map(normalizeStoredCharacter)
        const loaded = repairGuTingshenConversationStages(removeFailedTransportMessages(storedConversations), persistedCharacters).map((conversation) => recoverConversationDirector(conversation, persistedCharacters))
        markDurableClean('weijing.conversations', loaded)
        setConversations(loaded)
      }
      markDurableClean('weijing.memoryEntries', storedEntries); markDurableClean('weijing.conversationTrash', storedTrash); markDurableClean('weijing.plotTemplates', storedPlotTemplates); markDurableClean('weijing.globalMemoryApi', storedGlobalMemoryApi)
      if (storedIdentities?.length) { markDurableClean('weijing.identities', storedIdentities); setIdentities(storedIdentities) }
      else if (storedIdentity) setIdentities([{ ...storedIdentity, id: storedIdentity.id || 'persona-default' }])
      if (storedConfigs) setMemoryConfigs(migrateMemoryConfigs(storedConfigs))
      if (storedEntries) setMemoryEntries(storedEntries)
      const startup = wallpaperStartupRef.current
      const loadedCharacters = (storedCharacters || startup.characters).map(normalizeStoredCharacter)
      const loadedConversations = storedConversations || startup.conversations
      const loadedExplicit = loadedConversations.find((item) => item.id === startup.activeConversationId)
      const loadedCharacterId = loadedCharacters.some((item) => item.id === startup.activeId) ? startup.activeId : loadedCharacters[0]?.id || demoCharacter.id
      const loadedConversation = loadedExplicit?.kind === 'group' ? loadedExplicit : loadedConversations.find((item) => item.id === startup.activeConversationId && item.characterId === loadedCharacterId) || loadedConversations.filter((item) => item.characterId === loadedCharacterId).sort((a, b) => b.updatedAt - a.updatedAt)[0]
      const legacyFrost = loadedConversation ? read(conversationFrostKey(loadedConversation.id), loadedConversation.themeFrost ?? startup.chatBackgroundFrost) : startup.chatBackgroundFrost
      let loadedWallpapers = migrateLegacyWallpaper(storedWallpapers ?? read(WALLPAPERS_KEY, undefined), storedBackground ?? read('weijing.chatBackground', ''), wallpaperScopeKey(loadedConversation, loadedCharacterId), legacyFrost)
      // v246：壁纸已在库里、没有旧版数据要迁移时，启动不再把整份壁纸（图片 data URL）原样写回一遍。
      const wallpapersAlreadyStored = Boolean(storedWallpapers) && !storedBackground && !read('weijing.chatBackground', '') && read('weijing.themeWallpapersV1', false)
      if (!read('weijing.themeWallpapersV1', false)) {
        loadedWallpapers = migrateThemeWallpapers(loadedWallpapers, loadedConversations)
        try { write('weijing.themeWallpapersV1', true) } catch { /* Re-running the merge is harmless. */ }
      }
      if (wallpapersAlreadyStored) markDurableClean(WALLPAPERS_KEY, loadedWallpapers)
      setChatWallpapers(loadedWallpapers)
      setWallpaperHydrationReady(true)
      if (!read('weijing.defaultThemePresetId', '')) {
        // One-time, stable default for installs that never stored one.
        const legacyDefault = legacyDefaultThemeId(loadedConversations)
        if (legacyDefault) { setDefaultThemePresetId(legacyDefault); try { write('weijing.defaultThemePresetId', legacyDefault) } catch { /* recomputed next launch */ } }
      }
      if (!read('weijing.personaScopeV76', false)) {
        const loadedIdentities = storedIdentities?.length ? storedIdentities : storedIdentity ? [{ ...storedIdentity, id: storedIdentity.id || 'persona-default' }] : read<UserIdentity[]>('weijing.identities', [])
        const repair = repairLeakedGlobalPersona(loadedConversations, loadedIdentities, read('weijing.activePersona', 'persona-default'))
        if (repair) {
          const cleared = new Set(repair.conversations.filter((item, index) => item !== loadedConversations[index]).map((item) => item.id))
          setActivePersonaId(repair.activePersonaId)
          if (cleared.size) setConversations((current) => current.map((item) => cleared.has(item.id) ? { ...item, personaId: undefined } : item))
        }
        try { write('weijing.personaScopeV76', true) } catch { /* re-running is harmless */ }
      }
      if (storedGlobalMemoryApi) setGlobalMemoryApi(storedGlobalMemoryApi)
      if (storedStoryProjects) setStoryProjects(normalizeStoryProjects(storedStoryProjects))
      if (storedPlotTemplates) setPlotTemplates(storedPlotTemplates)
      if (storedTrash) setConversationTrash(storedTrash)
      setPersistenceReady(true)
    }).catch(() => { setPersistenceReady(true); setWallpaperStorageError('壁纸设置未能读取，请刷新后重试；旧壁纸数据仍保留。') })
    navigator.storage?.estimate().then(({ usage = 0, quota = 0 }) => setStorageUsage(`${(usage / 1048576).toFixed(1)} MB / ${(quota / 1048576).toFixed(0)} MB`))
    return () => { cancelled = true }
  }, [])
  useEffect(() => {
    const preset = allThemes.find((item) => item.id === effectiveThemeId)
    if (preset) {
      applyThemePreset(preset, false)
      // Per-chat frost only belongs to a chat whose own theme is on screen.
      const ownTheme = scopedConversation?.themePresetId === preset.id ? scopedConversation : undefined
      const savedFrost = ownTheme ? read<number | undefined>(conversationFrostKey(ownTheme.id), undefined) : undefined
      if (typeof savedFrost === 'number') setChatBackgroundFrost(savedFrost)
      else if (typeof ownTheme?.themeFrost === 'number') setChatBackgroundFrost(ownTheme.themeFrost)
    } else if (themeBoundRef.current) {
      // This chat has no bound theme: go back to the default instead of keeping
      // whatever the previously opened chat applied.
      themeBoundRef.current = false
      const fallback = unboundThemeRef.current
      if (fallback) {
        setChatTheme(fallback.mode); setChatBaseColor(fallback.baseColor); setChatTextColor(fallback.textColor)
        setChatNarrationColor(fallback.narrationColor); setChatQuoteColor(fallback.quoteColor); setChatBackgroundFrost(fallback.frost)
      }
    }
    // Theme helpers are recreated with theme state; rerunning for those identities would
    // overwrite an in-progress edit. Conversation/preset changes are the intended trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedConversation?.id, effectiveThemeId, persistenceReady])
  useEffect(() => {
    if (!persistenceReady) return
    setConversations((current) => {
      const repaired = current.map((conversation) => recoverConversationDirector(conversation, characters))
      return repaired.some((conversation, index) => conversation !== current[index]) ? repaired : current
    })
  }, [characters, persistenceReady])
  useEffect(() => { if (persistenceReady) writeDurable('weijing.characters', characters) }, [characters, persistenceReady])
  const libraryAutoGroupSignature = useMemo(() => JSON.stringify({
    projects: storyProjects.map((project) => [project.id, project.title, project.status, project.characterIds, project.directorCharacterId]),
    conversations: conversations.map((conversation) => [conversation.id, conversation.kind, conversation.title, conversation.chatGroup, conversation.characterId, conversation.participantIds, conversation.directorCharacterId, Boolean(conversation.phone)]),
  }), [storyProjects, conversations])
  useEffect(() => {
    if (!persistenceReady) return
    setCharacters((current) => autoOrganizeLibraryCharacters(current, storyProjects, conversations))
    // The signature excludes messages and timestamps so streaming cannot retrigger organisation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistenceReady, libraryAutoGroupSignature])
  useEffect(() => { if (persistenceReady) writeDurable('weijing.plotTemplates', plotTemplates) }, [plotTemplates, persistenceReady])
  useEffect(() => { if (persistenceReady) writeDurable('weijing.storyProjects', storyProjects) }, [storyProjects, persistenceReady])
  useEffect(() => {
    if (!persistenceReady || generatingIds.length) return
    storyProjects
      .filter((project) => project.status === 'active' && project.autoContinuity.enabled && !project.autoContinuity.needsReview && hasUnprocessedAssistantMessages(project, conversations))
      .forEach((project) => { void runAutomaticContinuity(project) })
    // The project/message state drives this scheduler. Including the callback identity would
    // retrigger it while a continuity run updates state; the runner has its own re-entry guard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, storyProjects, generatingIds.length, persistenceReady])
  useEffect(() => write('weijing.activeCharacter', activeId), [activeId])
  useEffect(() => setCharacterIntroExpanded(false), [activeId])
  useEffect(() => {
    if (!persistenceReady) return
    // Streaming used to serialize the entire conversation into localStorage + IndexedDB
    // for every token. Keep durability, but coalesce the hot stream into one final write.
    const timer = window.setTimeout(() => writeDurable('weijing.conversations', conversations), generatingIds.length ? 800 : 0)
    return () => window.clearTimeout(timer)
  }, [conversations, persistenceReady, generatingIds.length])
  useEffect(() => { if (persistenceReady) writeDurable('weijing.conversationTrash', conversationTrash) }, [conversationTrash, persistenceReady])
  useEffect(() => write('weijing.activeConversation', activeConversation?.id || ''), [activeConversation?.id])
  useEffect(() => { if (persistenceReady) writeDurable('weijing.identities', identities) }, [identities, persistenceReady])
  useEffect(() => { write('weijing.activePersona', activePersonaId) }, [activePersonaId])
  useEffect(() => write('weijing.worldbook', worldbook), [worldbook])
  useEffect(() => { write('weijing.presetSections', presetSections); write('weijing.preset', enabledPresetText(presetSections)) }, [presetSections])
  useEffect(() => write('weijing.apiChannels', apiChannels), [apiChannels])
  useEffect(() => saveToolServiceConfig(toolService), [toolService])
  // 语义召回：本地数据读完后才接上数据源（避免空列表把向量当成过期清掉），约 60 秒后后台增量建索引；关着时什么也不做。
  useEffect(() => {
    if (!persistenceReady) return
    registerSemanticSources({ conversations: () => conversationsRef.current, channels: () => apiChannelsRef.current })
    scheduleSemanticIndex(60_000)
  }, [persistenceReady])
  useEffect(() => write('weijing.activeApiChannel', api.id), [api.id])
  useEffect(() => write('weijing.senseInteraction', stripSenseNotice(senseSettings)), [senseSettings])
  useEffect(() => write('weijing.api', { baseUrl: api.baseUrl, apiKey: api.apiKey, modelName: api.modelName, maxTokenField: api.maxTokenField }), [api])
  useEffect(() => { if (persistenceReady) writeDurable('weijing.memoryConfigs', memoryConfigs) }, [memoryConfigs, persistenceReady])
  useEffect(() => { if (persistenceReady) writeDurable('weijing.globalMemoryApi', globalMemoryApi) }, [globalMemoryApi, persistenceReady])
  useEffect(() => { if (persistenceReady) writeDurable('weijing.memoryEntries', memoryEntries) }, [memoryEntries, persistenceReady])
  useEffect(() => {
    if (!persistenceReady || conversationMemoryMigrationRunningRef.current) return
    const migration = migrateCardMemoriesToConversations(characters, conversations)
    if (!migration.changed) return
    conversationMemoryMigrationRunningRef.current = true
    setCharacters(migration.characters)
    setConversations(migration.conversations)
    window.queueMicrotask(() => { conversationMemoryMigrationRunningRef.current = false })
  }, [characters, conversations, persistenceReady])
  useEffect(() => { write('weijing.temperature', temperature); write('weijing.topP', topP); write('weijing.memoryLength', memoryLength); write('weijing.maxTokens', maxTokens); write('weijing.streaming', streaming) }, [temperature, topP, memoryLength, maxTokens, streaming])
  useEffect(() => write('weijing.chatLayout', chatLayout), [chatLayout])
  useEffect(() => write('weijing.filmCard', filmCardEnabled), [filmCardEnabled])
  useEffect(() => write('weijing.statusTheme', statusTheme), [statusTheme])
  useEffect(() => { write('weijing.uiFontScale', uiFontScale); write('weijing.uiFontWeight', uiFontWeight) }, [uiFontScale, uiFontWeight])
  useEffect(() => { if (!themeBoundRef.current) write('weijing.chatTheme', chatTheme) }, [chatTheme])
  useEffect(() => syncPwaThemeColor(displayAppearance.baseColor), [displayAppearance.baseColor])
  // v415：小手机聊天只画自己的背景（当前聊天 → 所有小手机聊天 → 微信浅灰），不画主题/普通聊天壁纸；编辑那套壁纸仍用 displayWallpaper。
  const phoneWallActive = page === 'chat' && Boolean(activeConversation?.phone)
  const shownWallpaper = phoneWallActive ? phoneWallAsChatWallpaper(resolvePhoneWall(phoneWalls, activeConversation?.id).wall) : displayWallpaper
  const currentWallpaperImage = wallpaperImage(shownWallpaper, displayAvatar)
  // v348: sample the whole wallpaper (after base/veil compositing); light → keep dark text, dark → white text.
  const [wallpaperLight, setWallpaperLight] = useState(false)
  useEffect(() => {
    if (!currentWallpaperImage) { setWallpaperLight(false); return }
    let cancelled = false
    const wallpaper = { enabled: shownWallpaper.enabled, source: shownWallpaper.source, image: '', imageOpacity: shownWallpaper.imageOpacity, color: shownWallpaper.color, colorOpacity: shownWallpaper.colorOpacity }
    const aspect = (window.innerWidth || 390) / (window.innerHeight || 844)
    void sampleImageTopColor(currentWallpaperImage, aspect, 1).then((avg) => { if (!cancelled) setWallpaperLight(avg ? isLightWallpaper(wallpaperTopColor(wallpaper, displayAppearance.baseColor, avg)) : false) })
    return () => { cancelled = true }
  }, [currentWallpaperImage, displayAppearance.baseColor, shownWallpaper.enabled, shownWallpaper.source, shownWallpaper.color, shownWallpaper.imageOpacity, shownWallpaper.colorOpacity])
  useEffect(() => {
    // Full-screen iOS PWA: the chat wallpaper runs under the notch, so the top fade
    // (--wall-top) and the root background take the wallpaper's own top-edge colour.
    const root = document.documentElement
    if (page !== 'chat' && page !== 'persona-window') { root.style.backgroundColor = displayAppearance.baseColor; return }
    let cancelled = false
    const wallpaper = { enabled: shownWallpaper.enabled, source: shownWallpaper.source, image: '', imageOpacity: shownWallpaper.imageOpacity, color: shownWallpaper.color, colorOpacity: shownWallpaper.colorOpacity }
    const apply = (hex: string) => {
      if (cancelled) return
      root.style.setProperty('--wall-top', hex)
      root.style.backgroundColor = hex
      try { localStorage.setItem('weijing.wallTopColor', hex) } catch { /* private mode: next launch falls back to the theme colour */ }
    }
    const applyBottom = (hex: string) => { if (!cancelled) root.style.setProperty('--wall-bottom', hex) }
    if (!currentWallpaperImage) { const hex = wallpaperTopColor(wallpaper, displayAppearance.baseColor); apply(hex); applyBottom(hex) }
    else {
      const height = Number.parseFloat(root.style.height) || window.innerHeight || 844
      const aspect = (window.innerWidth || 390) / height
      void sampleImageTopColor(currentWallpaperImage, aspect).then((top) => apply(wallpaperTopColor(wallpaper, displayAppearance.baseColor, top)))
      void sampleImageTopColor(currentWallpaperImage, aspect, .12, true).then((bottom) => applyBottom(wallpaperTopColor(wallpaper, displayAppearance.baseColor, bottom)))
    }
    return () => { cancelled = true }
  }, [page, displayAppearance.baseColor, currentWallpaperImage, shownWallpaper.enabled, shownWallpaper.source, shownWallpaper.color, shownWallpaper.imageOpacity, shownWallpaper.colorOpacity])
  useEffect(() => write('weijing.customThemes', customThemes), [customThemes])
  useEffect(() => { write('weijing.petEnabled', petEnabled); write('weijing.petVariant', petVariant); write('weijing.petPosition', petPosition) }, [petEnabled, petVariant, petPosition])
  useEffect(() => write('weijing.groupReplyMode', groupReplyMode), [groupReplyMode])
  useEffect(() => { write('weijing.replyHelperApiId', replyHelperApiId); write('weijing.replyHelperModelName', replyHelperModelName) }, [replyHelperApiId, replyHelperModelName])
  useEffect(() => {
    write('weijing.chatFontSize', chatFontSize)
    if (themeBoundRef.current) return
    write('weijing.chatTextColor', chatTextColor)
    write('weijing.chatNarrationColor', chatNarrationColor)
    write('weijing.chatQuoteColor', chatQuoteColor)
    write('weijing.chatBaseColor', chatBaseColor)
    write('weijing.chatBackgroundFrost', chatBackgroundFrost)
  }, [chatFontSize, chatTextColor, chatNarrationColor, chatQuoteColor, chatBaseColor, chatBackgroundFrost])
  useEffect(() => {
    if (!persistenceReady || !wallpaperHydrationReady) return
    let current = true
    void durableSetIfChanged(WALLPAPERS_KEY, chatWallpapers).then(() => {
      if (!current) return
      setWallpaperStorageError('')
      try { localStorage.removeItem(WALLPAPERS_KEY) } catch { /* Database copy is saved. */ }
      if (!legacyWallpaperClearedRef.current) {
        legacyWallpaperClearedRef.current = true
        // Clear the old shared image only after the independent map is durable.
        try { localStorage.removeItem('weijing.chatBackground') } catch { /* Migration remains authoritative. */ }
        void durableSet('weijing.chatBackground', '').catch((error) => console.error('旧壁纸清理失败', error))
      }
    }).catch(() => { if (current) setWallpaperStorageError('壁纸尚未保存成功，请检查设备储存空间后重试；当前预览仍保留。') })
    return () => { current = false }
  }, [chatWallpapers, persistenceReady, wallpaperHydrationReady])
  // v410：进「应用设置」不再自动 JSON.stringify 整库（几十 MB 聊天 + 头像/壁纸 data URL 在 iPhone 上会被杀进程）。
  // 只在她点「计算」时估算，遍历累加、分批让出主线程，不生成大字符串。
  const [appDataBusy, setAppDataBusy] = useState(false)
  const measureAppData = async () => {
    if (appDataBusy) return
    setAppDataBusy(true)
    noteStage('settings:数据大小')
    try {
      const bytes = await estimateDataBytesAsync({ characters, conversations, identities, storyProjects, globalMemoryApi, memoryConfigs, memoryEntries, chatWallpapers, plotTemplates })
      setAppDataUsage(`约 ${formatBytes(bytes)}`)
    } catch { setAppDataUsage('计算失败') }
    finally { setAppDataBusy(false); noteStage('settings') }
  }
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)
  useEffect(() => {
    document.documentElement.classList.toggle('chat-layout-flat', chatLayout === 'flat')
    return () => document.documentElement.classList.remove('chat-layout-flat')
  }, [chatLayout])
  useEffect(() => () => {
    generationControllers.current.forEach((controller) => controller.abort())
    memoryRunsRef.current.forEach((controller) => controller.abort())
    if (scrollUiFrameRef.current !== null) window.cancelAnimationFrame(scrollUiFrameRef.current)
    if (chatJumpHideTimerRef.current !== null) window.clearTimeout(chatJumpHideTimerRef.current)
  }, [])
  useEffect(() => { if (activeApiId !== api.id) setActiveApiId(api.id) }, [activeApiId, api.id])
  useLayoutEffect(() => {
    const textarea = composerRef.current
    if (!textarea) return
    setComposerCanExpand(fitComposer(textarea))
  }, [draft, page, activeConversation?.id])
  useEffect(() => {
    // v224：视口/宽度变化（转屏、键盘、窗口缩放）会改变换行，重新判断是否溢出。
    if (page !== 'chat') return
    const textarea = composerRef.current
    if (!textarea) return
    let frame: number | null = null
    let lastWidth = textarea.clientWidth
    const refit = () => {
      if (frame !== null) return
      frame = window.requestAnimationFrame(() => {
        frame = null
        const current = composerRef.current
        if (current) setComposerCanExpand(fitComposer(current))
      })
    }
    const onWidth = () => { const width = composerRef.current?.clientWidth ?? 0; if (width !== lastWidth) { lastWidth = width; refit() } }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onWidth)
    observer?.observe(textarea)
    window.addEventListener('resize', refit)
    window.addEventListener('orientationchange', refit)
    window.visualViewport?.addEventListener('resize', refit)
    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', refit)
      window.removeEventListener('orientationchange', refit)
      window.visualViewport?.removeEventListener('resize', refit)
    }
  }, [page, activeConversation?.id])
  useEffect(() => {
    if (page !== 'chat' || pendingMessageJumpRef.current?.conversationId !== activeConversation?.id) return
    let highlight: Element | null = null
    const timer = window.setTimeout(() => {
      const target = pendingMessageJumpRef.current
      if (!target || target.conversationId !== activeConversation?.id) return
      const element = messageListRef.current?.querySelector(`[data-message-id="${target.messageId}"]`)
      if (!element) return
      element.scrollIntoView({ block: 'center' })
      element.classList.add('story-message-highlight')
      highlight = element
      pendingMessageJumpRef.current = null
    }, 400)
    const clear = window.setTimeout(() => highlight?.classList.remove('story-message-highlight'), 2400)
    return () => { window.clearTimeout(timer); window.clearTimeout(clear); highlight?.classList.remove('story-message-highlight') }
  }, [page, activeConversation?.id])
  useEffect(() => {
    if (!composerExpanded) return
    const frame = window.requestAnimationFrame(() => expandedComposerRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [composerExpanded])
  useEffect(() => setComposerExpanded(false), [activeConversation?.id])
  useEffect(() => setQuoteDraft((current) => current && current.conversationId !== activeConversation?.id ? null : current), [activeConversation?.id])
  useLayoutEffect(() => {
    if (page !== 'chat') phoneCanvasRef.current?.scrollTo({ top: 0, left: 0 })
  }, [page])
  const librarySheetOpen = librarySheet !== null || groupEditor !== null || chatGroupSheet !== null || chatGroupEditor !== null
  useLayoutEffect(() => {
    // iOS standalone: index.html sizes the layout boxes with inline heights; give
    // boxes React just mounted (expanded composer, a re-created canvas) the current value.
    (window as Window & { __weijingApplyAppHeight?: () => void }).__weijingApplyAppHeight?.()
  }, [page, composerExpanded, librarySheetOpen])
  useLayoutEffect(() => {
    if (page !== 'chat') return
    const list = messageListRef.current
    if (!list) return
    const conversationKey = chatScrollKey
    const returnToLatest = pendingChatLatestScrollRef.current === conversationKey
    const scrollSnapshots = chatScrollSnapshotsRef.current
    pendingChatScrollRestoreRef.current = conversationKey
    let firstFrame: number | null = null
    let secondFrame: number | null = null
    let settleTimer: number | null = null
    const restore = () => {
      if (pendingChatScrollRestoreRef.current !== conversationKey) return
      const touchMarkAtRestore = chatTouchUntilRef.current
      const target = returnToLatest ? scrollChatToLatest(list) : applyChatScrollSnapshot(list, conversationKey)
      pendingChatScrollRestoreRef.current = null
      const distanceToBottom = Math.max(0, list.scrollHeight - target - list.clientHeight)
      chatScrollSnapshotsRef.current.set(conversationKey, {
        top: target,
        stickToBottom: distanceToBottom <= 96,
      })
      setChatJump({ up: target > 240, down: distanceToBottom > 280, visible: false })
      if (returnToLatest) {
        // Let iOS finish laying out the header, composer and rich message cards,
        // then pin to the actual final message instead of the stale first extent.
        settleTimer = window.setTimeout(() => {
          if (pendingChatLatestScrollRef.current !== conversationKey) return
          const latestTarget = scrollChatToLatest(list)
          chatScrollSnapshotsRef.current.set(conversationKey, { top: latestTarget, stickToBottom: true })
          if (!generationControllers.current.has(conversationKey)) pendingChatLatestScrollRef.current = null
          setChatJump({ up: latestTarget > 240, down: false, visible: false })
        }, 180)
      } else if (target > 0) {
        // v203：回到正在读的位置后，图片/卡片晚到的布局可能把列表弹回 0；
        // 她没碰过屏幕就再放回去一次（不加载更早的消息）。
        settleTimer = window.setTimeout(() => {
          if (chatTouchUntilRef.current !== touchMarkAtRestore || list.scrollTop > 8) return
          const maximum = Math.max(0, list.scrollHeight - list.clientHeight)
          list.scrollTop = Math.min(target, maximum)
          rememberChatScroll(conversationKey)
        }, 240)
      }
    }
    firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(restore)
    })
    return () => {
      rememberChatScroll(conversationKey)
      // Leaving a chat she was following at the bottom: next time it opens with the
      // newest 60 again. If she was reading history, keep the loaded rows so her
      // saved scroll position still points at the same messages.
      if (scrollSnapshots.get(conversationKey)?.stickToBottom !== false) {
        setChatWindowAnchors((current) => {
          if (!(conversationKey in current)) return current
          const next = { ...current }
          delete next[conversationKey]
          return next
        })
      }
      if (firstFrame !== null) window.cancelAnimationFrame(firstFrame)
      if (secondFrame !== null) window.cancelAnimationFrame(secondFrame)
      if (settleTimer !== null) window.clearTimeout(settleTimer)
      if (pendingChatScrollRestoreRef.current === conversationKey) pendingChatScrollRestoreRef.current = null
    }
    // The helper intentionally closes over the current conversation key; adding it here would
    // recreate the restoration effect on every render and lose the saved position.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, chatScrollKey])
  useLayoutEffect(() => {
    if (page !== 'chat') return
    const list = messageListRef.current
    const marker = messageListLayoutMarkerRef.current
    const composer = composerDockRef.current
    if (!list || !marker) return
    const conversationKey = chatScrollKey

    let layoutFrame: number | null = null
    let markerHeight = 1
    const pageElement = list.closest<HTMLElement>('.chat-page')
    const refreshScrollGeometry = () => {
      if (layoutFrame !== null) window.cancelAnimationFrame(layoutFrame)
      layoutFrame = window.requestAnimationFrame(() => {
        layoutFrame = window.requestAnimationFrame(() => {
          // Safari can keep the pre-toggle scroll extent for a native <details>
          // inside a flex scroller. A one-pixel end-marker change invalidates that
          // cached extent without replacing the character card's HTML or open state.
          // Her finger is on the list: forcing a relayout now cancels the iOS drag.
          if (Date.now() < chatTouchUntilRef.current) return
          // v203：在这一刻读位置。以前在排队时就读，回到聊天时新列表还是 0，
          // 等位置恢复完再把 0 写回去 → 一回来就跳到最顶端（加载更早 60 条）。
          const liveScrollTop = list.scrollTop
          markerHeight = markerHeight === 1 ? 2 : 1
          marker.style.flexBasis = `${markerHeight}px`
          marker.style.height = `${markerHeight}px`
          void list.offsetHeight
          const snapshot = chatScrollSnapshotsRef.current.get(conversationKey)
          if (pendingChatLatestScrollRef.current === conversationKey) {
            scrollChatToLatest(list)
          } else {
            list.scrollTop = resolveRelayoutScrollTop({
              restorePending: pendingChatScrollRestoreRef.current === conversationKey,
              snapshot,
              liveTop: liveScrollTop,
              maxScrollTop: list.scrollHeight - list.clientHeight,
            })
          }
        })
      })
    }
    const syncComposerClearance = () => {
      if (!composer) return
      const composerRect = composer.getBoundingClientRect()
      const pageRect = pageElement?.getBoundingClientRect()
      const clearance = pageRect ? composerTailHeight(pageRect, composerRect) : Math.max(122, Math.ceil(composerRect.height) + 42)
      list.style.setProperty('--composer-clearance', `${clearance}px`)
      list.querySelector<HTMLElement>('.message-list-tail')?.style.setProperty('height', `${clearance}px`)
    }
    const handleDetailsToggle = (event: Event) => {
      if (event.target instanceof HTMLDetailsElement) refreshScrollGeometry()
    }

    const richContentObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refreshScrollGeometry)
    const observeMessageContent = () => list.querySelectorAll<HTMLElement>('.message-row, .message-safe-html, .message-script-frame').forEach((node) => richContentObserver?.observe(node))
    const messageObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => {
      observeMessageContent()
      refreshScrollGeometry()
    })
    const composerObserver = composer && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      syncComposerClearance()
      refreshScrollGeometry()
    }) : null
    const pageObserver = pageElement && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      syncComposerClearance()
      refreshScrollGeometry()
    }) : null

    list.addEventListener('toggle', handleDetailsToggle, true)
    observeMessageContent()
    messageObserver?.observe(list, { childList: true, subtree: true })
    if (composer && composerObserver) composerObserver.observe(composer)
    if (pageElement) pageObserver?.observe(pageElement)
    syncComposerClearance()

    return () => {
      list.removeEventListener('toggle', handleDetailsToggle, true)
      richContentObserver?.disconnect()
      messageObserver?.disconnect()
      composerObserver?.disconnect()
      pageObserver?.disconnect()
      if (layoutFrame !== null) window.cancelAnimationFrame(layoutFrame)
      list.style.removeProperty('--composer-clearance')
    }
  }, [page, chatScrollKey])
  useEffect(() => {
    if (page !== 'chat') return
    const list = messageListRef.current
    const composer = composerDockRef.current
    if (!list) return
    // Arm before the viewport changes (composer focus, or index.html's
    // will-change event) so we still see whether she was at the bottom; re-pin
    // whenever the list's height actually changes while armed.
    const arm = () => { keyboardScrollPin.arm() }
    const pin = () => { keyboardScrollPin.pin() }
    // Her own touch / wheel on the list means she wants to scroll: never yank her back.
    // It also ends "follow the newest reply": while a reply is generating, the
    // follow flag stays armed and every live update (the 幕后安排 timer ticks each
    // second) would otherwise pull her back to the bottom.
    const release = () => {
      chatTouchUntilRef.current = Date.now() + 60_000
      keyboardScrollPin.release()
      if (pendingChatLatestScrollRef.current === chatScrollKey) pendingChatLatestScrollRef.current = null
    }
    const listObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(pin)
    listObserver?.observe(list)
    const pageElement = list.closest<HTMLElement>('.chat-page')
    const pageObserver = pageElement && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(pin) : null
    if (pageElement) pageObserver?.observe(pageElement)
    window.addEventListener(VIEWPORT_WILL_CHANGE_EVENT, arm)
    window.addEventListener(VIEWPORT_CHANGE_EVENT, pin)
    composer?.addEventListener('focusin', arm)
    const touchEnd = () => {
      // Momentum keeps scrolling after the finger lifts; then the list follows
      // the newest reply again only if she ended near the bottom.
      chatTouchUntilRef.current = Date.now() + 800
    }
    const wheel = () => { release(); touchEnd() }
    list.addEventListener('touchstart', release, { passive: true })
    list.addEventListener('touchend', touchEnd, { passive: true })
    list.addEventListener('touchcancel', touchEnd, { passive: true })
    list.addEventListener('wheel', wheel, { passive: true })
    return () => {
      list.removeEventListener('touchend', touchEnd)
      list.removeEventListener('touchcancel', touchEnd)
      list.removeEventListener('wheel', wheel)
      listObserver?.disconnect()
      pageObserver?.disconnect()
      window.removeEventListener(VIEWPORT_WILL_CHANGE_EVENT, arm)
      window.removeEventListener(VIEWPORT_CHANGE_EVENT, pin)
      composer?.removeEventListener('focusin', arm)
      list.removeEventListener('touchstart', release)
      keyboardScrollPin.release()
    }
  }, [page, chatScrollKey, keyboardScrollPin])
  useLayoutEffect(() => {
    if (page !== 'chat' || pendingChatLatestScrollRef.current !== chatScrollKey) return
    const list = messageListRef.current
    if (!list) return
    const conversationKey = chatScrollKey
    let firstFrame: number | null = null
    let secondFrame: number | null = null
    const settleTimers: number[] = []
    const settleLatestScroll = () => {
      if (pendingChatLatestScrollRef.current !== conversationKey || Date.now() < chatTouchUntilRef.current) return
      const target = scrollChatToLatest(list)
      chatScrollSnapshotsRef.current.set(conversationKey, { top: target, stickToBottom: true })
      setChatJump({ up: target > 240, down: false, visible: false })
    }
    firstFrame = window.requestAnimationFrame(() => {
      settleLatestScroll()
      secondFrame = window.requestAnimationFrame(settleLatestScroll)
    })
    // Rich cards, iframe responses and iOS keyboard/layout changes can land long
    // after React commits a streamed chunk. Re-pin across that entire settling
    // window; the request is released only when generation has actually ended.
    ;[80, 220, 460, 760].forEach((delay, index) => {
      settleTimers.push(window.setTimeout(() => {
        settleLatestScroll()
        if (index === 3 && !generationControllers.current.has(conversationKey)) pendingChatLatestScrollRef.current = null
      }, delay))
    })
    return () => {
      if (firstFrame !== null) window.cancelAnimationFrame(firstFrame)
      if (secondFrame !== null) window.cancelAnimationFrame(secondFrame)
      settleTimers.forEach((timer) => window.clearTimeout(timer))
    }
    // Message identity changes on each streamed render; rerun the settling pass
    // so late status bars, rich cards, and iframe height reports cannot move the view.
  }, [page, chatScrollKey, messages, generatingIds.length])
  useLayoutEffect(() => {
    // "加载更早" prepended rows above her: keep the rows she was looking at in place.
    const pending = pendingChatPrependRef.current
    if (!pending || pending.key !== chatScrollKey) return
    pendingChatPrependRef.current = null
    const list = messageListRef.current
    if (!list) return
    list.scrollTop = pending.top + (list.scrollHeight - pending.height)
  }, [chatWindowStart, chatScrollKey])
  useEffect(() => {
    // Following the latest message in a long session: drop back to the newest 60 rows.
    if (page !== 'chat' || generatingIds.includes(chatScrollKey)) return
    const atBottom = chatScrollSnapshotsRef.current.get(chatScrollKey)?.stickToBottom !== false
    if (trimmedChatWindowAnchor(messages, chatWindowStart, atBottom) === undefined) return
    setChatWindowAnchors((current) => {
      const next = { ...current }
      delete next[chatScrollKey]
      return next
    })
  }, [page, chatScrollKey, messages, chatWindowStart, generatingIds])
  useEffect(() => { noteStage(page) }, [page])
  const pageTitle = useMemo(() => page === 'home' ? '惟境' : page === 'characters' ? '角色' : '', [page])
  const openBackstageNotes = (conversationId: string) => {
    // v189：离开聊天前先记住她看到哪儿，返回时回到原位而不是最顶端
    if (page === 'chat') rememberChatScroll()
    const book = conversations.find((item) => item.id === conversationId)?.backstageNotebook
    setBackstageSeenSnapshot(book?.seenAt || 0)
    setBackstageNotice(null)
    setBackstageReplying('')
    setConversations((current) => current.map((item) => item.id === conversationId && item.backstageNotebook ? { ...item, backstageNotebook: { ...item.backstageNotebook, seenAt: Date.now() } } : item))
    setDrawer(null)
    navigate('backstage-notes')
  }
  const navigate = (target: Page, reopenDrawer?: Drawer) => {
    // v410：进页面之前先记面包屑——iOS 内存不够直接杀进程时来不及写。
    noteStage(target)
    // v203：从聊天进任何子页面（幕后手记、小手机、设置页…）都先记住她看到哪儿
    if (page === 'chat') rememberChatScroll()
    if (page === 'chat' && reopenDrawer === 'right') pendingChatLatestScrollRef.current = chatScrollKey
    setHistory((current) => [...current, { page, reopenDrawer }])
    setDrawer(null)
    setConversationMenuId(null)
    setPage(target)
  }
  const replacePage = (target: Page) => {
    noteStage(target)
    setDrawer(null)
    setConversationMenuId(null)
    setPage(target)
  }
  const goHome = () => {
    setHistory([])
    replacePage('home')
  }
  const goBack = () => {
    const previous = history[history.length - 1]
    if (!previous) { goHome(); return }
    if (previous.page === 'chat' && previous.reopenDrawer === 'right') pendingChatLatestScrollRef.current = chatScrollKey
    noteStage(previous.page)
    setHistory((current) => current.slice(0, -1))
    setPage(previous.page)
    setDrawer(previous.reopenDrawer || null)
    setConversationMenuId(null)
  }

  const abortConversation = (conversationId: string) => {
    conversationStopRevisions.current.set(conversationId, (conversationStopRevisions.current.get(conversationId) || 0) + 1)
    generationControllers.current.get(conversationId)?.abort()
    generationSpeakerRef.current.delete(conversationId)
    const rollback = generationRollbacks.current.get(conversationId)
    if (rollback) setConversations((current) => current.map((item) => item.id === conversationId ? { ...rollback.conversation, temporaryPlot: item.temporaryPlot } : item))
    // 卡住或失败时点停止：没写出任何字的“正在回应…”占位不留在聊天里。
    else setConversations((current) => current.map((item) => item.id === conversationId && item.messages.some((message) => message.role === 'assistant' && isPendingAssistantText(message.text || '')) ? { ...item, messages: item.messages.filter((message) => !(message.role === 'assistant' && isPendingAssistantText(message.text || ''))) } : item))
    generationRollbacks.current.delete(conversationId)
    generationControllers.current.delete(conversationId)
    setGeneratingIds((current) => current.filter((id) => id !== conversationId))
  }

  const markStoryHistoryForReview = (conversationId: string, baselineAssistantMessageId?: number) => {
    setStoryProjects((current) => current.map((project) => project.conversationIds.includes(conversationId) ? {
      ...project,
      autoContinuity: {
        ...project.autoContinuity,
        needsReview: true,
        ...(baselineAssistantMessageId ? {
          lastProcessedAssistantMessageIds: {
            ...project.autoContinuity.lastProcessedAssistantMessageIds,
            [conversationId]: baselineAssistantMessageId,
          },
          lastError: '当前对话已重启：旧剧情不再作为当前剧本依据；如需继续使用剧本场记，请重新检查并保存驾驶舱。',
        } : {
          lastError: '检测到对话历史改写：旧分支事实待复核；关系阶段和指定事件仍会保留并继续生效。请重新分析并保存驾驶舱。',
        }),
        lastSummary: undefined,
      },
      updatedAt: Date.now(),
    } : project))
  }

  // v511 表格记忆对话级开关（长记忆页 / 表格页 / 小手机聊天信息共用）。
  const toggleMemoryTablesFor = (id: string) => setConversations((current) => current.map((item) => item.id === id ? { ...item, memoryTablesOff: item.memoryTablesOff ? undefined : true } : item))

  const rewriteConversationHistory = (conversation: Conversation, nextMessages: Message[]) => ({
    ...conversation,
    messages: nextMessages,
    // v511 撤回到这里：表格回到那次改表之前（只删中间一句不回滚）。
    ...(conversation.memoryTables ? { memoryTables: rollbackMemoryTables(normalizeMemoryTables(conversation.memoryTables), nextMessages).tables } : {}),
    historyRevision: (conversation.historyRevision || 0) + 1,
    memorySummarizedCount: 0,
    updatedAt: Date.now(),
  })

  const resetApiConnection = () => {
    setConnection('idle')
    setConnectionMessage('配置已修改，请重新测试')
  }
  const updateApiChannel = (next: ApiChannel) => setApiChannels((current) => current.map((item) => item.id === next.id ? next : item))
  const selectApiChannel = (id: string) => {
    setActiveApiId(id)
    setConnection('idle')
    setConnectionMessage('已切换渠道，请测试连接')
    setChatError('')
  }
  const addApiChannel = (seed?: Partial<ApiChannel>) => {
    const channel = { ...createApiChannel(apiChannels.length + 1), ...seed }
    setApiChannels((current) => [...current, channel])
    selectApiChannel(channel.id)
  }
  const deleteApiChannel = (id: string) => {
    if (apiChannels.length <= 1 || !window.confirm(`删除 API 渠道“${api.name}”？`)) return
    const next = apiChannels.filter((item) => item.id !== id)
    setApiChannels(next)
    selectApiChannel(next[0].id)
  }

  const updateMemoryConfig = (patch: Partial<MemoryConfig>) => setMemoryConfigs((current) => ({ ...current, [activeCharacter.id]: { ...(current[activeCharacter.id] || defaultMemoryConfig()), ...patch } }))
  const updateMemoryApi = (patch: Partial<ApiConfig>) => {
    if (currentMemoryConfig.useGlobalApi !== false) setGlobalMemoryApi((current) => ({ ...current, ...patch }))
    else updateMemoryConfig({ api: { ...currentMemoryConfig.api, ...patch } })
  }
  const selectLibraryCharacter = (id: string) => {
    setActiveId(id)
    // Character-library selection is independent from the currently open group chat.
    // Otherwise the group's lead member keeps overriding every selected card.
    setActiveConversationId('')
    setMemoryConfigs((current) => current[id] ? current : { ...current, [id]: defaultMemoryConfig() })
    setMemoryEntries((current) => current[id] ? current : { ...current, [id]: [] })
  }
  const openCharacter = (id: string) => {
    selectLibraryCharacter(id)
    navigate('character-detail')
  }
  const createCharacter = () => {
    if (!newCharacter.name.trim()) return
    const character = { ...createBlankCharacter(newCharacter), avatar: newCharacter.avatar || undefined }
    setCharacters((current) => [...current, character])
    setActiveConversationId('')
    setMemoryConfigs((current) => ({ ...current, [character.id]: defaultMemoryConfig() }))
    setMemoryEntries((current) => ({ ...current, [character.id]: [] }))
    setActiveId(character.id)
    setNewCharacter({ name: '', tagline: '', description: '', greeting: '', tags: '', avatar: '' })
    replacePage('character-detail')
  }

  const createGroupConversation = ({ characterId, greeting }: GroupGreetingChoice) => {
    const minimum = groupDirectorDraft.enabled ? 1 : 2
    if (groupDraft.participantIds.length < minimum) { window.alert(groupDirectorDraft.enabled ? '请至少选择一张独立角色卡；导演会作为第二位成员自动加入。' : '群聊至少选择两个角色。'); return }
    const now = Date.now()
    const independentParticipants = groupDraft.participantIds.map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]
    const savedDirector = independentParticipants.find((item) => item.directorTemplateConfig)
    if (independentParticipants.filter((item) => item.directorTemplateConfig).length > 1) { window.alert('每个剧场只能选择一张共演导演卡。'); return }
    if (savedDirector && independentParticipants.length < 2) { window.alert('请再选择至少一张独立角色卡，与导演一起共演。'); return }
    const directorConfig = savedDirector?.directorTemplateConfig || (groupDirectorDraft.enabled ? {
      ...groupDirectorDraft,
      storyTitle: groupDirectorDraft.storyTitle.trim() || groupDraft.title.trim(),
      userProtagonist: groupDirectorDraft.userProtagonist.trim() || `${identity.name}：${identity.description}`,
      independentRoles: groupDirectorDraft.independentRoles.trim() || independentParticipants.map((item) => `${item.name}｜${item.tagline || item.description}｜由独立角色卡控制，导演不得代演`).join('\n'),
      apiId: groupDirectorDraft.apiId || api.id,
      modelName: groupDirectorDraft.modelName || api.modelName,
    } : undefined)
    const director = savedDirector ? instantiateLibraryDirector(savedDirector) : directorConfig ? createDirectorCharacter(directorConfig) : undefined
    const participants = director ? [...independentParticipants.filter((item) => item.id !== savedDirector?.id), director] : independentParticipants
    if (director) {
      setCharacters((current) => [...current, director])
      setMemoryConfigs((current) => ({ ...current, [director.id]: defaultMemoryConfig() }))
      setMemoryEntries((current) => ({ ...current, [director.id]: [] }))
    }
    const conversation: Conversation = {
      id: `group-${now}-${Math.random().toString(36).slice(2, 8)}`,
      kind: 'group', characterId: participants[0].id,
      participantIds: participants.map((item) => item.id),
      participantApiIds: Object.fromEntries(participants.map((item) => [item.id, item.id === director?.id ? (savedDirector ? groupDraft.apiIds[savedDirector.id] : directorConfig?.apiId) || api.id : groupDraft.apiIds[item.id] || api.id])),
      participantModelNames: Object.fromEntries(participants.map((item) => {
        if (item.id === director?.id) return [item.id, (savedDirector ? groupDraft.modelNames[savedDirector.id] : directorConfig?.modelName) || api.modelName]
        const channel = apiChannels.find((entry) => entry.id === (groupDraft.apiIds[item.id] || api.id)) || api
        return [item.id, groupDraft.modelNames[item.id] || channel.modelName]
      })),
      title: groupDraft.title.trim() || independentParticipants.map((item) => item.name).join('、'),
      messages: [{ id: now, role: 'assistant', text: greeting, characterId: characterId === savedDirector?.id ? director?.id : characterId }], createdAt: now, updatedAt: now, personaId: activePersonaId,
      directorCharacterId: director?.id,
      directorConfig,
      theaterWorldBackground: directorConfig ? buildSharedTheaterBackground(directorConfig) : undefined,
    }
    setConversations((current) => [...current, conversation])
    setActiveId(participants[0].id); setActiveConversationId(conversation.id)
    setGroupDraft({ title: '', participantIds: [], apiIds: {}, modelNames: {} }); setGroupDirectorDraft(createDirectorTemplateConfig()); setGroupReplyMode('specified')
    replacePage('chat')
  }

  const openGroupGreetingPicker = () => {
    const minimum = groupDirectorDraft.enabled ? 1 : 2
    if (groupDraft.participantIds.length < minimum) { window.alert(groupDirectorDraft.enabled ? '请至少选择一张独立角色卡。旁白导演会在建群时自动加入。' : '群聊至少选择两个角色。'); return }
    navigate('group-greeting-picker')
  }

  const openDraftDirectorEditor = () => {
    const selected = groupDraft.participantIds.map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]
    const currentIdentity = identities.find((item) => item.id === activePersonaId) || identity
    setGroupDirectorDraft((current) => ({
      ...current,
      storyTitle: current.storyTitle || groupDraft.title,
      userProtagonist: current.userProtagonist || `${currentIdentity.name}：${currentIdentity.description}`,
      independentRoles: current.independentRoles || selected.map((item) => `${item.name}｜${item.tagline || item.description}｜由独立角色卡控制，导演不得代演`).join('\n'),
      apiId: current.apiId || api.id,
      modelName: current.modelName || api.modelName,
    }))
    setDirectorEditorTarget('draft')
    navigate('director-template')
  }

  const saveDirectorToLibrary = (config = activeConversation?.directorConfig) => {
    if (!config || !persistenceReady) return
    const source = characters.find((item) => item.id === activeConversation?.directorCharacterId)
    if (!source) return
    const existing = characters.find((item) => item.directorLibrarySourceId === source.id && item.creator !== '惟境内置导演模板')
    const snapshot = config === activeConversation?.directorConfig ? source : { ...createDirectorCharacter(config, source.id), avatar: source.avatar }
    const card = saveDirectorLibraryCard(snapshot, config, existing)
    setCharacters((current) => {
      const old = current.find((item) => item.id === card.id)
      const next = old ? {
        ...card,
        libraryGroup: old.libraryGroup,
        libraryRole: old.libraryRole,
        libraryGroupSource: old.libraryGroupSource,
        libraryGroupOptOut: old.libraryGroupOptOut,
      } : card
      return [...current.filter((item) => item.id !== card.id), next]
    })
    if (!existing) {
      setMemoryConfigs((current) => ({ ...current, [card.id]: defaultMemoryConfig() }))
      setMemoryEntries((current) => ({ ...current, [card.id]: [] }))
    }
    window.alert(`已${existing ? '更新' : '保存'}到角色库：${card.name}。移出当前导演不会删除这张卡；可从“添加 / 配置 API”重新加入。`)
  }

  const saveConversationDirector = (config: DirectorTemplateConfig) => {
    if (!activeConversation?.directorCharacterId) return
    const existing = characters.find((item) => item.id === activeConversation.directorCharacterId)
    const nextDirector = {
      ...createDirectorCharacter(config, activeConversation.directorCharacterId),
      avatar: existing?.avatar,
      libraryGroup: existing?.libraryGroup,
      libraryRole: existing?.libraryRole,
      libraryGroupSource: existing?.libraryGroupSource,
      libraryGroupOptOut: existing?.libraryGroupOptOut,
    }
    setCharacters((current) => current.map((item) => item.id === nextDirector.id ? nextDirector : item))
    setConversations((current) => current.map((item) => item.id === activeConversation.id ? {
      ...item,
      directorConfig: config,
      theaterWorldBackground: buildSharedTheaterBackground(config),
      participantApiIds: { ...item.participantApiIds, [nextDirector.id]: config.apiId || item.participantApiIds?.[nextDirector.id] || api.id },
      participantModelNames: { ...item.participantModelNames, [nextDirector.id]: config.modelName || item.participantModelNames?.[nextDirector.id] || api.modelName },
      updatedAt: Date.now(),
    } : item))
    replacePage('chat')
  }

  const openConversationDirectorCreator = () => {
    if (!activeConversation || activeConversation.directorCharacterId) return
    const independentParticipants = conversationMemberIds(activeConversation).map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]
    setGroupDirectorDraft({
      ...createDirectorTemplateConfig(),
      storyTitle: activeConversation.title,
      userProtagonist: `${identity.name}：${identity.description}`,
      independentRoles: independentParticipants.map((item) => `${item.name}｜${item.tagline || item.description}｜由独立角色卡控制，导演不得代演`).join('\n'),
      openingState: '承接当前对话的最新一轮继续推进；已经发生的消息均为历史事实，不得重演旧开场。',
      apiId: api.id,
      modelName: api.modelName,
    })
    setDirectorEditorTarget('conversation-new')
    navigate('director-template', 'right')
  }

  const addConversationDirector = (config: DirectorTemplateConfig) => {
    if (!activeConversation || activeConversation.directorCharacterId) return
    const directorConfig = { ...config, enabled: true, apiId: config.apiId || api.id, modelName: config.modelName || api.modelName }
    const director = createDirectorCharacter(directorConfig)
    const upgraded = addConversationParticipant(activeConversation, director.id, {
      apiId: directorConfig.apiId,
      modelName: directorConfig.modelName,
      title: activeConversation.title,
    })
    setCharacters((current) => [...current, director])
    setMemoryConfigs((current) => ({ ...current, [director.id]: defaultMemoryConfig() }))
    setMemoryEntries((current) => ({ ...current, [director.id]: [], [activeConversation.id]: current[activeConversation.id] || [] }))
    setConversations((current) => current.map((item) => item.id === activeConversation.id ? {
      ...upgraded,
      participantApiIds: { ...upgraded.participantApiIds, [director.id]: directorConfig.apiId },
      participantModelNames: { ...upgraded.participantModelNames, [director.id]: directorConfig.modelName },
      directorCharacterId: director.id,
      directorConfig,
      theaterWorldBackground: buildSharedTheaterBackground(directorConfig),
      updatedAt: Date.now(),
    } : item))
    setGroupReplyMode('specified')
    setDirectorEditorTarget('conversation')
    replacePage('chat')
  }

  const beginGroupWithGreeting = (choice: GroupGreetingChoice) => {
    if (!newConversationSourceId) { createGroupConversation(choice); return }
    const source = conversations.find((item) => item.id === newConversationSourceId && item.kind === 'group')
    if (!source) { setNewConversationSourceId(null); replacePage('chat'); return }
    const conversation = createFreshConversationFrom(source, choice.greeting, choice.characterId)
    setConversations((current) => [...current, conversation])
    setMemoryEntries((current) => ({ ...current, [conversation.id]: [] }))
    setActiveConversationId(conversation.id)
    setActiveId(choice.characterId)
    setNewConversationSourceId(null)
    replacePage('chat')
  }

  const conversationMemberIds = (conversation = activeConversation) => conversation?.kind === 'group' ? (conversation.participantIds || []) : conversation ? [conversation.characterId] : []
  // v441：幕后手记 / 戏外群聊挑人时，长剧情单聊的客串者也算（群剧情的客串者本来就是群成员）。
  const backstageMemberIds = (conversation = activeConversation) => [...new Set([...conversationMemberIds(conversation), ...(conversation?.kind === 'group' ? [] : (conversation?.cameos || []).map((cameo) => cameo.characterId))])]
  const addConversationMember = (characterId: string) => {
    if (!activeConversation || conversationMemberIds().includes(characterId)) return
    const selected = characters.find((item) => item.id === characterId)
    if (selected?.directorTemplateConfig && activeConversation.directorCharacterId) { window.alert('当前剧场已有导演，请先移出旧导演再加入。'); return }
    const director = selected?.directorTemplateConfig ? instantiateLibraryDirector(selected) : undefined
    const participantId = director?.id || characterId
    if (director) {
      setCharacters((current) => [...current, director])
      setMemoryConfigs((current) => ({ ...current, [director.id]: defaultMemoryConfig() }))
      setMemoryEntries((current) => ({ ...current, [director.id]: [] }))
    }
    const participantIds = [...conversationMemberIds(), characterId]
    const title = participantIds.map((id) => characters.find((character) => character.id === id)?.name).filter(Boolean).join('、')
    setConversations((current) => current.map((item) => {
      if (item.id !== activeConversation.id) return item
      const next = addConversationParticipant(item, participantId, { apiId: api.id, modelName: api.modelName, title })
      return director ? { ...next, directorCharacterId: director.id, directorConfig: structuredClone(selected!.directorTemplateConfig!), theaterWorldBackground: next.theaterWorldBackground || buildSharedTheaterBackground(selected!.directorTemplateConfig!) } : next
    }))
    setGroupReplyMode('specified')
  }
  const removeConversationMember = (characterId: string) => {
    if (!activeConversation) return
    const remaining = conversationMemberIds().filter((id) => id !== characterId)
    if (!remaining.length) return
    const remainingName = characters.find((character) => character.id === remaining[0])?.name || '角色'
    setConversations((current) => current.map((item) => item.id === activeConversation.id ? removeConversationParticipant(item, characterId, remainingName) || item : item))
    setActiveId(remaining[0])
  }
  const closeMemberManagement = () => {
    setMemberManagementMode(false)
    setManagedMemberIds([])
  }
  const toggleManagedMember = (characterId: string) => {
    const memberIds = conversationMemberIds()
    setManagedMemberIds((current) => {
      if (current.includes(characterId)) return current.filter((id) => id !== characterId)
      if (current.length >= memberIds.length - 1) {
        window.alert('当前对话至少要保留一位成员。')
        return current
      }
      return [...current, characterId]
    })
  }
  const removeManagedMembers = () => {
    if (!activeConversation || !managedMemberIds.length) return
    const remaining = conversationMemberIds().filter((id) => !managedMemberIds.includes(id))
    if (!remaining.length) return
    if (!window.confirm(`从当前对话移出已选的 ${managedMemberIds.length} 位成员？\n\n角色卡和已有消息都会保留。`)) return
    const remainingName = characters.find((character) => character.id === remaining[0])?.name || '角色'
    const conversationId = activeConversation.id
    const selected = [...managedMemberIds]
    setConversations((current) => current.map((item) => item.id === conversationId ? removeConversationParticipants(item, selected, remainingName) : item))
    setActiveId(remaining[0])
    closeMemberManagement()
  }
  const updateConversationMemberApi = (characterId: string, channelId: string) => {
    if (!activeConversation) return
    const modelName = apiChannels.find((channel) => channel.id === channelId)?.modelName || ''
    setConversations((current) => current.map((item) => item.id === activeConversation.id ? { ...item, participantApiIds: { ...(item.participantApiIds || {}), [characterId]: channelId }, participantModelNames: { ...(item.participantModelNames || {}), [characterId]: modelName } } : item))
  }
  const updateConversationMemberModel = (characterId: string, modelName: string) => {
    if (!activeConversation) return
    setConversations((current) => current.map((item) => item.id === activeConversation.id ? { ...item, participantModelNames: { ...(item.participantModelNames || {}), [characterId]: modelName } } : item))
  }

  const addImportedCharacter = (character: Character, nextPage: Page = 'character-detail') => {
    setCharacters((current) => {
      const existing = current.find((item) => item.id === character.id)
      const next = existing ? {
        ...character,
        libraryGroup: existing.libraryGroupOptOut ? undefined : existing.libraryGroup ?? character.libraryGroup,
        libraryRole: existing.libraryRole ?? character.libraryRole,
        libraryGroupSource: existing.libraryGroupSource ?? character.libraryGroupSource,
        libraryGroupOptOut: existing.libraryGroupOptOut || character.libraryGroupOptOut,
      } : character
      return [...current.filter((item) => item.id !== character.id), next]
    })
    setActiveConversationId('')
    setMemoryConfigs((current) => ({ ...current, [character.id]: defaultMemoryConfig() }))
    setMemoryEntries((current) => ({ ...current, [character.id]: [] }))
    setActiveId(character.id)
    replacePage(nextPage)
  }

  const handleCharacterFile = async (file?: File) => {
    if (!file) return
    setImportState('reading')
    setImportError('')
    try {
      setPendingImport(await importCharacterCard(file))
      navigate('import-preview')
      setImportState('idle')
    } catch (error) {
      setImportState('error')
      setImportError(error instanceof Error ? error.message : '角色卡导入失败')
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleCharacterUrl = async () => {
    const url = characterUrl.trim()
    if (!url) return
    setImportState('reading')
    setImportError('')
    try {
      const parsed = new URL(url)
      if (!/^https?:$/.test(parsed.protocol)) throw new Error('请填写 http 或 https 角色卡地址')
      const response = await fetch(parsed.toString(), { mode: 'cors' })
      if (!response.ok) throw new Error(`下载失败（${response.status}）`)
      const blob = await response.blob()
      const pathname = decodeURIComponent(parsed.pathname)
      const extension = blob.type.includes('json') || pathname.toLowerCase().endsWith('.json') ? '.json' : '.png'
      const filename = pathname.split('/').filter(Boolean).pop() || `角色卡${extension}`
      const file = new File([blob], filename.includes('.') ? filename : `${filename}${extension}`, { type: blob.type || (extension === '.json' ? 'application/json' : 'image/png') })
      setPendingImport(await importCharacterCard(file))
      setCharacterUrl('')
      navigate('import-preview')
      setImportState('idle')
    } catch (error) {
      setImportState('error')
      const message = error instanceof TypeError ? '该网址禁止跨域读取，请下载角色卡后用文件导入' : error instanceof Error ? error.message : 'URL 角色卡导入失败'
      setImportError(message)
    }
  }

  const duplicateCharacter = (character: Character) => {
    const copy = structuredClone(character)
    copy.id = crypto.randomUUID()
    copy.name = `${character.name} · 副本`
    copy.sourceFileName = undefined
    setCharacters((current) => [...current, copy])
    setMemoryConfigs((current) => ({ ...current, [copy.id]: defaultMemoryConfig() }))
    setMemoryEntries((current) => ({ ...current, [copy.id]: [] }))
    setCharacterMenuId(null)
  }
  const removeCharacters = (characterIds: string[]) => {
    const deletedCharacterIds = new Set(characterIds.filter((id) => characters.some((character) => character.id === id)))
    if (!deletedCharacterIds.size) return
    if (characters.length - deletedCharacterIds.size < 1) { window.alert('至少保留一个角色。'); return }

    const deletedCharacters = characters.filter((character) => deletedCharacterIds.has(character.id))
    const nextCharacters = characters.filter((character) => !deletedCharacterIds.has(character.id))
    const snapshots = new Map<string, Character>(deletedCharacters.map((character): [string, Character] => [character.id, { ...character, rawCard: undefined, characterBook: undefined, characterMemory: undefined }]))
    const singleConversations = conversations.filter((conversation) => conversation.kind !== 'group' && deletedCharacterIds.has(conversation.characterId))
    const affectedGroups = conversations.filter((conversation) => conversation.kind === 'group' && conversation.participantIds?.some((id) => deletedCharacterIds.has(id)))
    const deletedConversationIds = new Set(singleConversations.map((conversation) => conversation.id))
    const preservedGroupConversationIds = new Set<string>()
    ;[...singleConversations, ...affectedGroups].forEach((conversation) => abortConversation(conversation.id))
    // v390：删卡时单聊先进回收站（带上旧卡快照），不再直接永久删除；重新导入同名卡后可恢复并接回。
    if (singleConversations.length) {
      const trashed = singleConversations.map((conversation) => createConversationTrashEntry({ ...conversation, archivedCharacters: { ...(conversation.archivedCharacters || {}), ...(snapshots.get(conversation.characterId) ? { [conversation.characterId]: snapshots.get(conversation.characterId)! } : {}) } }, memoryEntries[conversation.id] || [], storyProjects.filter((project) => project.conversationIds.includes(conversation.id)).map((project) => project.id)))
      setConversationTrash((current) => [...trashed, ...current.filter((item) => !trashed.some((entry) => entry.conversation.id === item.conversation.id))].slice(0, 50))
    }

    const nextConversations = conversations.flatMap((conversation) => {
      if (deletedConversationIds.has(conversation.id)) return []
      if (conversation.kind !== 'group' || !conversation.participantIds?.some((id) => deletedCharacterIds.has(id))) return [conversation]
      const remaining = conversation.participantIds.filter((id) => !deletedCharacterIds.has(id))
      if (!remaining.length) {
        deletedConversationIds.add(conversation.id)
        return []
      }
      let detached: Conversation | null = conversation
      for (const removedId of conversation.participantIds.filter((id) => deletedCharacterIds.has(id))) {
        const remainingName = nextCharacters.find((candidate) => candidate.id === detached?.participantIds?.find((id) => id !== removedId))?.name || '角色'
        detached = detached ? removeConversationParticipant(detached, removedId, remainingName) : null
      }
      if (!detached) {
        deletedConversationIds.add(conversation.id)
        return []
      }
      preservedGroupConversationIds.add(conversation.id)
      const archived = Object.fromEntries([...deletedCharacterIds]
        .map((id) => [id, snapshots.get(id)])
        .filter((entry): entry is [string, Character] => Boolean(entry[1])))
      return [{ ...detached, archivedCharacters: { ...(conversation.archivedCharacters || {}), ...archived } }]
    })
    setCharacters(nextCharacters)
    setConversations(nextConversations)
    setMemoryConfigs((current) => {
      const next = { ...current }
      deletedCharacterIds.forEach((id) => delete next[id])
      return next
    })
    setMemoryEntries((current) => {
      const next = { ...current }
      deletedCharacterIds.forEach((id) => delete next[id])
      deletedConversationIds.forEach((id) => delete next[id])
      return next
    })
    setStoryProjects((current) => current.map((project) => {
      const touched = project.characterIds.some((id) => deletedCharacterIds.has(id)) || project.conversationIds.some((id) => deletedConversationIds.has(id)) || Boolean(project.directorCharacterId && deletedCharacterIds.has(project.directorCharacterId))
      if (!touched) return project
      const checkpoints = { ...project.autoContinuity.lastProcessedAssistantMessageIds }
      deletedConversationIds.forEach((id) => delete checkpoints[id])
      return {
        ...project,
        characterIds: project.characterIds.filter((id) => !deletedCharacterIds.has(id)),
        conversationIds: project.conversationIds.filter((id) => !deletedConversationIds.has(id)),
        directorCharacterId: project.directorCharacterId && deletedCharacterIds.has(project.directorCharacterId) ? undefined : project.directorCharacterId,
        autoContinuity: { ...project.autoContinuity, needsReview: true, lastProcessedAssistantMessageIds: checkpoints, lastError: project.conversationIds.some((id) => preservedGroupConversationIds.has(id)) ? '角色已从群聊移出；对话与记忆已保留，请复核驾驶舱角色绑定。' : '角色或绑定对话已删除，请复核驾驶舱。', lastSummary: undefined },
        updatedAt: Date.now(),
      }
    }))
    setCharacterMenuId(null)
    setSelectedCharacterIds((current) => current.filter((id) => !deletedCharacterIds.has(id)))
    const activeRetainedConversation = nextConversations.find((item) => item.id === activeConversationId)
    if (activeRetainedConversation) {
      setActiveId(activeRetainedConversation.participantIds?.[0] || activeRetainedConversation.characterId)
      setActiveConversationId(activeRetainedConversation.id)
    } else if (deletedCharacterIds.has(activeId) || deletedConversationIds.has(activeConversationId)) {
      const nextCharacter = nextCharacters[0]
      const nextConversation = nextConversations.filter((item) => item.characterId === nextCharacter.id).sort((a, b) => b.updatedAt - a.updatedAt)[0]
      setActiveId(nextCharacter.id)
      setActiveConversationId(nextConversation?.id || '')
    }
  }
  const remapCharacterId = (oldId: string, newId: string) => {
    if (!oldId || !newId || oldId === newId) return
    setConversations((current) => current.map((conversation) => remapCharacterIdInConversation(conversation, oldId, newId)))
    setConversationTrash((current) => current.map((entry) => ({ ...entry, conversation: remapCharacterIdInConversation(entry.conversation, oldId, newId) })))
    setMemoryEntries((current) => {
      if (!current[oldId]) return current
      // v408：删卡重导后接回：旧卡和新卡下同一条记忆只留一份。
      const next = { ...current, [newId]: mergeLongMemoryLists(current[newId] || [], current[oldId]) }
      delete next[oldId]
      return next
    })
  }
  const deleteCharacter = (character: Character) => {
    if (characters.length <= 1) { window.alert('至少保留一个角色。'); return }
    const singleCount = conversations.filter((conversation) => conversation.kind !== 'group' && conversation.characterId === character.id).length
    const groupCount = conversations.filter((conversation) => conversation.kind === 'group' && conversation.participantIds?.includes(character.id)).length
    const prompt = groupCount
      ? `删除角色“${character.name}”？\n\n会删除角色卡和专属记忆，${singleCount} 段单聊移进回收站（重新导入同名卡后可恢复）；${groupCount} 个群聊会保留全部消息与群聊记忆，仅移出这个旧角色实例。之后可重新导入新版角色卡并拉回群聊。`
      : `删除角色“${character.name}”和专属记忆？\n\n他的 ${singleCount} 段单聊会移进回收站，重新导入同名卡后可以恢复。`
    if (!window.confirm(prompt)) return
    removeCharacters([character.id])
  }
  const toggleCharacterSelection = (characterId: string) => setSelectedCharacterIds((current) => current.includes(characterId)
    ? current.filter((id) => id !== characterId)
    : [...current, characterId])
  useEffect(() => { write('weijing.libraryCollapsed', collapsedLibraryGroups) }, [collapsedLibraryGroups])
  const toggleLibraryGroup = (key: string) => setCollapsedLibraryGroups((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key])
  const openLibrarySheet = (ids: string[]) => {
    const picked = characters.filter((item) => ids.includes(item.id))
    if (!picked.length) return
    setLibrarySheet(libraryPlacementDraft(characters, ids))
  }
  const saveLibrarySheet = () => {
    if (!librarySheet) return
    const group = librarySheet.group?.trim()
    setCharacters((current) => assignLibraryGroup(current, librarySheet.ids, { group, ...(librarySheet.role !== undefined ? { role: librarySheet.role } : {}) }))
    if (group) setCollapsedLibraryGroups((current) => current.filter((item) => item !== group))
    setLibrarySheet(null)
    if (characterSelectionMode) closeCharacterSelection()
  }
  useEffect(() => { write('weijing.chatCollapsed', collapsedChatGroups) }, [collapsedChatGroups])
  const toggleChatGroup = (key: string) => setCollapsedChatGroups((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key])
  const saveChatGroupSheet = () => {
    if (!chatGroupSheet) return
    setConversations((current) => assignChatGroup(current, [chatGroupSheet.id], chatGroupSheet.group))
    setChatGroupSheet(null)
  }
  const openChatGroupEditor = (name: string) => setChatGroupEditor({ original: name, name, memberIds: conversations.filter((item) => item.chatGroup === name).map((item) => item.id) })
  const saveChatGroupEditor = () => {
    if (!chatGroupEditor) return
    if (!chatGroupEditor.name.trim()) { window.alert('组名不能为空。想解散这个组，就把聊天全部取消勾选。'); return }
    setConversations((current) => setChatGroupMembers(current, chatGroupEditor.original, chatGroupEditor.name, chatGroupEditor.memberIds))
    setChatGroupEditor(null)
  }
  const saveMomentToMemory = (groupIds: string[], title: string, content: string) => {
    const now = Date.now()
    setMemoryEntries((current) => {
      const next = { ...current }
      for (const groupId of groupIds) {
        const group = conversations.find((item) => item.id === groupId)
        if (!group) continue
        next[groupId] = [...(next[groupId] || []), { id: crypto.randomUUID(), createdAt: now, title, content, sourceCount: 1, historyRevision: group.historyRevision || 0 }]
      }
      return next
    })
  }
  const postMessageToMoments = (message: Message) => {
    if (!activeConversation) return
    const members = communityMemberIds(conversations)
    const authorId = message.role === 'assistant' ? message.characterId || activeConversation.characterId : USER_AUTHOR
    setMomentSeed({ authorId: authorId === USER_AUTHOR || members.includes(authorId) ? authorId : USER_AUTHOR, sourceConversationId: activeConversation.id, sourceExcerpt: excerptFromMessage(message.text) })
    setMessageMenuId(null)
    setPhoneDraft(null)
    setPhoneTab('moments')
    navigate('phone')
  }
  // 从小手机聊天回到小手机列表：截回历史里的小手机那一层，而不是再压一层，
  // 否则小手机页的返回会跳回刚才的聊天，来回打转回不到首页。
  const returnToPhoneList = () => {
    setPhoneDraft(null)
    setHistory((current) => {
      const index = current.map((entry) => entry.page).lastIndexOf('phone')
      return index >= 0 ? current.slice(0, index) : [{ page: 'home' }]
    })
    replacePage('phone')
  }
  const leavePhonePage = () => {
    const editing = Boolean(phoneDraft?.editingId)
    // 改群设置时按返回也算保存（保存按钮在成员列表最底下，很容易直接返回把改动丢掉）。
    if (editing && phoneDraft && phoneDraft.memberIds.filter((id) => characters.some((item) => item.id === id)).length >= 2) { savePhoneGroup(); return }
    setPhoneDraft(null)
    const previous = history[history.length - 1]
    if (!editing && previous?.page === 'chat' && activeConversation?.phone) { goHome(); return }
    goBack()
  }
  // 小手机未读：旧会话第一次见到时记成已读；正在看的小手机会话随时标已读。
  const phoneReadMissing = conversations.some((item) => item.phone && item.phone.readId === undefined)
  useEffect(() => {
    if (!phoneReadMissing) return
    setConversations((current) => current.map((item) => item.phone && item.phone.readId === undefined ? { ...item, phone: { ...item.phone, readId: latestMessageId(item) } } : item))
  }, [phoneReadMissing])
  const viewingPhoneId = page === 'chat' && activeConversation?.phone ? activeConversation.id : ''
  const viewingPhoneLatest = viewingPhoneId && activeConversation ? latestMessageId(activeConversation) : 0
  useEffect(() => {
    if (!viewingPhoneId) return
    setConversations((current) => current.map((item) => item.id === viewingPhoneId && item.phone && (item.phone.readId || 0) < viewingPhoneLatest ? { ...item, phone: { ...item.phone, readId: viewingPhoneLatest } } : item))
  }, [viewingPhoneId, viewingPhoneLatest])
  const phoneUnread = conversations.reduce((sum, item) => {
    if (!item.phone) return sum
    const count = phoneUnreadCount(item)
    return item.phone.dm ? { ...sum, dms: sum.dms + count } : { ...sum, groups: sum.groups + count }
  }, { groups: 0, dms: 0 })
  // 「拼成员」群头像跟着成员走：设置页里加减成员时立刻重拼。
  const phoneDraftCollageKey = phoneDraft?.avatarCollage ? phoneDraft.memberIds.map((id) => `${id}:${phoneAvatarSignature(characters.find((item) => item.id === id)?.avatar)}`).join('|') : ''
  useEffect(() => {
    if (!phoneDraftCollageKey || !phoneDraft) return
    let cancelled = false
    const members = phoneDraft.memberIds.map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))
    if (!members.length) return
    void collageAvatar(members).then((avatar) => { if (!cancelled) setPhoneDraft((draft) => draft?.avatarCollage ? { ...draft, avatar } : draft) }).catch(() => undefined)
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneDraftCollageKey])
  // 已保存的拼图群头像：成员换了头像（或旧数据成员变了）时在后台重拼。
  const savedCollageKey = conversations.filter((item) => item.phone?.avatarCollage).map((item) => `${item.id}=${(item.participantIds || []).map((id) => `${id}:${phoneAvatarSignature(characters.find((entry) => entry.id === id)?.avatar)}`).join(',')}`).join('|')
  const savedCollageSeen = useRef<Record<string, string>>({})
  useEffect(() => {
    if (!savedCollageKey) return
    let cancelled = false
    for (const entry of savedCollageKey.split('|')) {
      const [id, signature] = [entry.slice(0, entry.indexOf('=')), entry.slice(entry.indexOf('=') + 1)]
      const previous = savedCollageSeen.current[id]
      savedCollageSeen.current[id] = signature
      if (previous === undefined || previous === signature) continue
      const conversation = conversations.find((item) => item.id === id)
      const members = (conversation?.participantIds || []).map((memberId) => characters.find((item) => item.id === memberId)).filter((item): item is Character => Boolean(item))
      if (!members.length) continue
      void collageAvatar(members).then((avatar) => { if (!cancelled) setConversations((current) => current.map((item) => item.id === id && item.phone?.avatarCollage ? { ...item, phone: { ...item.phone, avatar } } : item)) }).catch(() => undefined)
    }
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedCollageKey])
  const phoneMembersPool = characters.filter((item) => item.creator !== '惟境内置导演模板' && !item.directorTemplateConfig)
  const openPhonePage = (editing?: Conversation) => {
    setPhoneDraft(editing ? { editingId: editing.id, title: editing.title, memberIds: [...(editing.participantIds || [])], bindings: { ...(editing.phone?.bindings || {}) }, moreBindings: Object.fromEntries(Object.entries(editing.phone?.moreBindings || {}).map(([id, list]) => [id, [...list]])), avatar: editing.phone?.avatar, avatarCollage: Boolean(editing.phone?.avatar && editing.phone?.avatarCollage), noticeText: activeNotice(editing.phone?.notice)?.text || '', noticeHours: -1, allowQuit: editing.phone?.allowQuit !== false, allowKick: editing.phone?.allowKick !== false, allowForumShare: editing.phone?.allowForumShare !== false, forumSync: !editing.phone?.forumSyncOff, admins: [...(editing.phone?.admins || [])], relayOff: readRelaySettings(editing.phone).enabled ? undefined : true, relayMax: readRelaySettings(editing.phone).max } : null)
    navigate('phone')
  }
  const togglePhoneMember = (id: string) => setPhoneDraft((current) => {
    if (!current) return current
    if (current.memberIds.includes(id)) {
      const bindings = { ...current.bindings }
      delete bindings[id]
      const moreBindings = { ...(current.moreBindings || {}) }
      delete moreBindings[id]
      return { ...current, memberIds: current.memberIds.filter((item) => item !== id), bindings, moreBindings }
    }
    const latest = phoneBindingCandidates(conversations, id)[0]
    return { ...current, memberIds: [...current.memberIds, id], bindings: latest ? { ...current.bindings, [id]: latest.id } : current.bindings }
  })
  const savePhoneGroup = () => {
    if (!phoneDraft) return
    const members = phoneDraft.memberIds.map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]
    if (members.length < 2) { window.alert('小手机群至少拉两张角色卡进来。'); return }
    const now = Date.now()
    const bindings = Object.fromEntries(Object.entries(phoneDraft.bindings).filter(([id, conversationId]) => phoneDraft.memberIds.includes(id) && conversationId))
    // v448 管理员：只留选中的成员（留置区里的管理员也留着，拉回来还是管理员）。
    const editingHeld = phoneDraft.editingId ? heldIds(conversations.find((item) => item.id === phoneDraft.editingId)?.phone?.holding) : []
    const draftAdmins = [...new Set(phoneDraft.admins || [])].filter((id) => phoneDraft.memberIds.includes(id) || editingHeld.includes(id))
    // 额外绑定：第一段空着时把第二段顶上去；去重，最多 3 段。
    const moreBindings: Record<string, string[]> = {}
    for (const id of phoneDraft.memberIds) {
      const all = [...new Set([phoneDraft.bindings[id], ...(phoneDraft.moreBindings?.[id] || [])].filter((item): item is string => Boolean(item)))].slice(0, PHONE_MAX_BINDINGS)
      if (all[0]) bindings[id] = all[0]
      if (all.length > 1) moreBindings[id] = all.slice(1)
    }
    // v435 这个群在聊天信息里「全员统一」过：新拉进来的人默认跟统一那份（老成员原有的那两格照旧保留）。
    const uniformNow = phoneDraft.editingId ? conversations.find((item) => item.id === phoneDraft.editingId)?.phone?.uniformModel : undefined
    const apiIds = Object.fromEntries(members.map((member) => [member.id, uniformNow ? uniformNow.apiId : api.id]))
    const modelNames = Object.fromEntries(members.map((member) => [member.id, uniformNow ? uniformNow.modelName : api.modelName]))
    const title = phoneDraft.title.trim() || '戏外小手机'
    const previousNotice = phoneDraft.editingId ? activeNotice(conversations.find((item) => item.id === phoneDraft.editingId)?.phone?.notice) : null
    const noticeText = (phoneDraft.noticeText || '').trim()
    const noticeHours = (phoneDraft.noticeHours ?? -1) < 0 ? 24 : phoneDraft.noticeHours ?? 24
    const notice = !noticeText ? undefined
      : previousNotice && previousNotice.text === noticeText && (phoneDraft.noticeHours ?? -1) < 0 ? previousNotice
      : { text: noticeText, at: now, until: noticeHours > 0 ? now + noticeHours * 3600000 : null }
    if (phoneDraft.editingId) {
      const editingId = phoneDraft.editingId
      const before = conversations.find((item) => item.id === editingId)?.participantIds || []
      const added = members.map((member) => member.id).filter((id) => !before.includes(id))
      const leftBefore = conversations.find((item) => item.id === editingId)?.phone?.left || {}
      added.forEach((id) => phoneQuitRef.current.delete(`${editingId}:${id}`))
      added.filter((id) => leftBefore[id]?.kicked).forEach((id) => writePoints(addPoints(readPoints(), id, 30, '造物主否决踢人，捞回', Date.now())))
      if (added.length) pendingWelcomeRef.current = { conversationId: editingId, ids: added.slice(0, 3), returning: Object.fromEntries(added.filter((id) => leftBefore[id]).map((id) => [id, leftBefore[id].reason])) }
      setConversations((current) => current.map((item) => {
        if (item.id !== editingId) return item
        const sameMembers = (item.participantIds || []).join('|') === members.map((member) => member.id).join('|')
        // v419 留置区的人不在成员里，但他的绑定、渠道、模型都留着（拉回时原样回来）；在这里又加回群的就不再算留置。
        const keepHeld = heldIds(item.phone?.holding).filter((id) => !phoneDraft.memberIds.includes(id))
        const keepFrom = <T,>(source: Record<string, T> | undefined) => Object.fromEntries(keepHeld.filter((id) => source && id in source).map((id) => [id, source![id]]))
        const heldBindings = { ...keepFrom(item.phone?.bindings), ...bindings }
        const heldMore = { ...keepFrom(item.phone?.moreBindings), ...moreBindings }
        const holdingNext = keepHeld.length ? Object.fromEntries(keepHeld.map((id) => [id, item.phone!.holding![id]])) : undefined
        return {
          ...item, title, characterId: members[0].id, participantIds: members.map((member) => member.id),
          participantApiIds: { ...apiIds, ...Object.fromEntries(Object.entries(item.participantApiIds || {}).filter(([id]) => phoneDraft.memberIds.includes(id) || keepHeld.includes(id))) },
          participantModelNames: { ...modelNames, ...Object.fromEntries(Object.entries(item.participantModelNames || {}).filter(([id]) => phoneDraft.memberIds.includes(id) || keepHeld.includes(id))) },
          phone: { ...item.phone, holding: holdingNext, bindings: heldBindings, moreBindings: heldMore, avatar: phoneDraft.avatar, avatarCollage: Boolean(phoneDraft.avatar && phoneDraft.avatarCollage), notice, allowQuit: phoneDraft.allowQuit !== false, allowKick: phoneDraft.allowKick !== false, allowForumShare: phoneDraft.allowForumShare !== false, forumSyncOff: phoneDraft.forumSync === false ? true : undefined, admins: draftAdmins.length ? draftAdmins : undefined, relayOff: phoneDraft.relayOff ? true : undefined, relayMax: phoneDraft.relayMax === undefined ? undefined : clampRelayMax(phoneDraft.relayMax), storySeen: resetStorySeenForBindingChanges(item.phone?.storySeen, item.phone?.bindings || {}, heldBindings), left: Object.fromEntries(Object.entries(item.phone?.left || {}).filter(([id]) => !phoneDraft.memberIds.includes(id))) },
          theaterWorldBackground: sameMembers && item.theaterWorldBackground?.trim() ? item.theaterWorldBackground : buildPhoneGroupBackground(members),
          updatedAt: now,
        }
      }))
      setPhoneDraft(null)
      goBack()
      return
    }
    const conversation: Conversation = {
      id: `group-phone-${now}-${Math.random().toString(36).slice(2, 8)}`,
      kind: 'group', characterId: members[0].id,
      participantIds: members.map((member) => member.id),
      participantApiIds: apiIds, participantModelNames: modelNames,
      title, messages: [], createdAt: now, updatedAt: now,
      phone: { bindings, moreBindings, avatar: phoneDraft.avatar, avatarCollage: Boolean(phoneDraft.avatar && phoneDraft.avatarCollage), notice, allowQuit: phoneDraft.allowQuit !== false, allowKick: phoneDraft.allowKick !== false, allowForumShare: phoneDraft.allowForumShare !== false, ...(phoneDraft.forumSync === false ? { forumSyncOff: true } : {}), ...(draftAdmins.length ? { admins: draftAdmins } : {}), ...(phoneDraft.relayOff ? { relayOff: true } : {}), ...(phoneDraft.relayMax !== undefined ? { relayMax: clampRelayMax(phoneDraft.relayMax) } : {}), readId: now },
      theaterWorldBackground: buildPhoneGroupBackground(members),
    }
    setConversations((current) => [...current, conversation])
    pendingWelcomeRef.current = { conversationId: conversation.id, ids: members.map((member) => member.id).slice(0, 3) }
    setPhoneDraft(null)
    setActiveId(members[0].id); setActiveConversationId(conversation.id)
    replacePage('chat')
  }
  // v435 聊天信息页的「群聊模型 / 成员模型 / 私聊模型」：读写的就是 participantApiIds / participantModelNames（发请求 conversationApiFor 读的同一份）。
  const phoneInfoModels = (conversation: Conversation): PhoneInfoModels => {
    const memberIds = conversation.participantIds?.length ? conversation.participantIds : [conversation.characterId]
    const members = memberIds.map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item)).map((item) => ({ id: item.id, name: item.name }))
    const id = conversation.id
    const patch = (change: (item: Conversation) => Conversation) => setConversations((current) => current.map((item) => item.id === id ? { ...change(item), updatedAt: Date.now() } : item))
    return {
      channels: apiChannels,
      rows: phoneModelRows(conversation, members, apiChannels, api),
      uniform: conversation.phone?.dm ? null : phoneUniformState(conversation, members.map((item) => item.id)),
      main: { apiId: api.id, modelName: api.modelName },
      onMember: (characterId, apiId, modelName) => patch((item) => setPhoneMemberModel(item, characterId, apiId, modelName)),
      onUniform: conversation.phone?.dm ? undefined : (apiId, modelName) => patch((item) => setPhoneUniformModel(item, apiId, modelName)),
      onFollowMembers: conversation.phone?.dm ? undefined : () => patch((item) => clearPhoneUniformModel(item)),
    }
  }
  const phoneDmConversation = (characterId: string) => {
    const existing = conversations.filter((item) => item.phone?.dm && item.participantIds?.[0] === characterId).sort((a, b) => b.updatedAt - a.updatedAt)[0]
    if (existing) return existing
    const character = characters.find((item) => item.id === characterId)
    if (!character) return undefined
    const now = Date.now()
    const binding = conversations.map((item) => item.phone && !item.phone.dm ? item.phone.bindings[characterId] : undefined).find(Boolean)
    return {
      id: `group-phone-dm-${now}-${Math.random().toString(36).slice(2, 8)}`,
      kind: 'group', characterId,
      participantIds: [characterId],
      participantApiIds: { [characterId]: api.id }, participantModelNames: { [characterId]: api.modelName },
      title: character.name, messages: [], createdAt: now, updatedAt: now,
      phone: { bindings: binding ? { [characterId]: binding } : {}, dm: true },
      theaterWorldBackground: buildPhoneGroupBackground([character]),
    } satisfies Conversation
  }
  const openPhoneDm = (characterId: string) => {
    const conversation = phoneDmConversation(characterId)
    if (!conversation) return
    if (!conversations.some((item) => item.id === conversation.id)) setConversations((current) => [...current, conversation])
    setActiveId(characterId); setActiveConversationId(conversation.id)
    navigate('chat')
  }
  const shareForumToChat = (conversationId: string, text: string) => {
    const target = conversations.find((item) => item.id === conversationId)
    if (!target) return
    setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, messages: [...item.messages, { id: nextMessageId(item.messages), role: 'user', text }], updatedAt: Date.now() } : item))
    window.alert(`已分享到「${target.title}」，下次有人说话时就看到了。`)
  }

  const forwardDmToGroup = (message: Message) => {
    const dm = activeConversation
    const identity = identityFor(dm)
    const characterId = dm?.participantIds?.[0]
    if (!dm?.phone?.dm || !characterId) return
    const groups = conversations.filter((item) => item.phone && !item.phone.dm && item.participantIds?.includes(characterId)).sort((a, b) => b.updatedAt - a.updatedAt)
    if (!groups.length) { window.alert('TA 不在任何小手机群里。'); return }
    const target = groups.length === 1 ? groups[0] : (() => {
      const answer = window.prompt(`转到哪个群？输入序号：\n${groups.map((group, index) => `${index + 1}. ${group.title}`).join('\n')}`, '1')
      return answer ? groups[Number(answer) - 1] : undefined
    })()
    if (!target) return
    const who = message.role === 'user' ? identity.name : characters.find((item) => item.id === message.characterId)?.name || '私聊'
    const cleaned = cleanPhoneOutput(message.text)
    if (!cleaned && containsPhoneReasoning(message.text)) { window.alert('这条只有模型内部分析，已拦截，不能转发。'); return }
    const text = `【转发私聊】${who}：${cleaned || message.text}`
    setConversations((current) => current.map((item) => item.id === target.id ? { ...item, messages: [...item.messages, { id: nextMessageId(item.messages), role: 'user', text }], updatedAt: Date.now() } : item))
    setMessageMenuId(null)
    window.alert(`已转到「${target.title}」，下次群里有人说话时大家就看到了。`)
  }
  const openGroupEditor = (name: string) => setGroupEditor({ original: name, name, memberIds: characters.filter((item) => item.libraryGroup === name).map((item) => item.id) })
  const saveGroupEditor = () => {
    if (!groupEditor) return
    if (!groupEditor.name.trim()) { window.alert('组名不能为空。想解散这个组，就把成员全部取消勾选。'); return }
    setCharacters((current) => setLibraryGroupMembers(current, groupEditor.original, groupEditor.name, groupEditor.memberIds))
    setGroupEditor(null)
  }
  const closeCharacterSelection = () => {
    setCharacterSelectionMode(false)
    setSelectedCharacterIds([])
  }
  const deleteSelectedCharacters = () => {
    const selectedCharacters = characters.filter((character) => selectedCharacterIds.includes(character.id))
    if (!selectedCharacters.length) return
    if (characters.length - selectedCharacters.length < 1) { window.alert('至少保留一个角色。'); return }
    const preview = selectedCharacters.slice(0, 3).map((character) => `“${character.name}”`).join('、')
    const remaining = selectedCharacters.length > 3 ? `等 ${selectedCharacters.length} 个角色` : ''
    if (!window.confirm(`删除${preview}${remaining}以及相关的全部会话、记忆和剧本绑定？此操作无法撤销。`)) return
    removeCharacters(selectedCharacters.map((character) => character.id))
    closeCharacterSelection()
  }
  const exportCharacter = (character: Character) => {
    downloadJson(`${character.name}-character-card-v3.json`, exportableCharacter(character))
    setCharacterMenuId(null)
  }
  const newSession = () => navigate('greeting-picker')
  const beginWithGreeting = (greeting: string) => {
    if (newConversationSourceId) {
      const source = conversations.find((item) => item.id === newConversationSourceId && item.kind !== 'group')
      if (!source) { setNewConversationSourceId(null); replacePage('chat'); return }
      const conversation = createFreshConversationFrom(source, greeting)
      setConversations((current) => [...current, conversation])
      setMemoryEntries((current) => ({ ...current, [conversation.id]: [] }))
      setActiveConversationId(conversation.id)
      setNewConversationSourceId(null)
    } else {
      const conversation = { ...createConversation(activeCharacter, greeting), personaId: activePersonaId }
      setConversations((current) => [...current, conversation])
      setActiveConversationId(conversation.id)
    }
    replacePage('chat')
  }

  const continueConversation = (character = activeCharacter) => {
    let conversation = conversations.filter((item) => !item.phone && item.characterId === character.id).sort((a, b) => b.updatedAt - a.updatedAt)[0]
    if (!conversation) {
      conversation = { ...createConversation(character), personaId: activePersonaId }
      setConversations((current) => [...current, conversation!])
    }
    setActiveId(character.id)
    setActiveConversationId(conversation.id)
    requestChatLatestScroll(conversation.id)
    navigate('chat')
  }

  // v426：首页「聊天」只接长剧情：当前就是长剧情就接它，否则接最近跑过的那段长剧情；
  // 以前按“当前角色”找，从小手机出来时当前角色是群里第一个人（傅承砚），就跳去他的旧剧情。
  const homeStoryConversation = activeConversation && !activeConversation.phone
    ? activeConversation
    : conversations.filter((item) => !item.phone).sort((a, b) => b.updatedAt - a.updatedAt)[0]
  const openConversation = (conversation: Conversation) => {
    requestChatLatestScroll(conversation.id)
    setActiveConversationId(conversation.id)
    setActiveId(conversation.participantIds?.[0] || conversation.characterId)
    setDrawer(null)
    setConversationMenuId(null)
    if (page !== 'chat') navigate('chat')
  }

  const updateIdentity = (patch: Partial<UserIdentity>) => {
    setIdentities((current) => current.map((item) => item.id === identity.id ? { ...item, ...patch, id: item.id } : item))
  }
  // Inside a chat a pick binds that chat only; from global settings it changes the
  // global identity used by home, 小手机 and new conversations.
  const selectIdentity = (id: string) => {
    if (scopedConversation && !scopedConversation.phone) {
      setConversations((current) => current.map((item) => item.id === scopedConversation.id ? { ...item, personaId: id, updatedAt: Date.now() } : item))
      return
    }
    setActivePersonaId(id)
  }
  const addIdentity = () => {
    const next: UserIdentity = { id: crypto.randomUUID(), name: `新身份 ${identities.length + 1}`, description: '填写这个用户角色的人设、背景、关系与行为边界。' }
    setIdentities((current) => [...current, next])
    selectIdentity(next.id)
  }
  const deleteIdentity = (id: string) => {
    if (identities.length <= 1) { window.alert('至少保留一个用户身份。'); return }
    const target = identities.find((item) => item.id === id)
    if (!window.confirm(`删除用户身份“${target?.name || '未命名'}”？`)) return
    const next = identities.filter((item) => item.id !== id)
    const fallbackId = next[0].id
    setIdentities(next)
    setActivePersonaId(fallbackId)
    setConversations((current) => current.map((item) => item.personaId === id ? { ...item, personaId: fallbackId } : item))
  }

  const renameConversation = (conversation: Conversation) => {
    const title = window.prompt('给这段对话重新命名', conversation.title)?.trim()
    if (!title) return
    setConversations((current) => current.map((item) => item.id === conversation.id ? { ...item, title, updatedAt: Date.now() } : item))
    setConversationMenuId(null)
  }

  const startNewConversation = (conversation: Conversation) => {
    if (conversation.kind === 'group') {
      setActiveId(conversation.participantIds?.[0] || conversation.characterId)
      setActiveConversationId(conversation.id)
      setNewConversationSourceId(conversation.id)
      setConversationMenuId(null)
      setDrawer(null)
      replacePage('group-greeting-picker')
      return
    }
    const character = characters.find((item) => item.id === conversation.characterId) || demoCharacter
    setActiveId(character.id)
    setActiveConversationId(conversation.id)
    setNewConversationSourceId(conversation.id)
    setConversationMenuId(null)
    setDrawer(null)
    replacePage('greeting-picker')
  }

  const restartConversation = (conversation: Conversation) => {
    if (!window.confirm(`重启“${conversation.title}”？\n\n当前剧情消息、摘要和本轮记忆会清空，回到原始开场白。角色卡、世界书、主题、成员和 API 设置会保留；如果想保留这段旧剧情，请先使用“克隆对话”。`)) return
    abortConversation(conversation.id)
    const fallbackCharacterId = conversation.kind === 'group' ? conversation.participantIds?.[0] : undefined
    const fallbackCharacter = characters.find((item) => item.id === (fallbackCharacterId || conversation.characterId)) || demoCharacter
    const restarted = restartConversationInPlace(conversation, fallbackCharacter.greeting, fallbackCharacterId)
    setConversations((current) => current.map((item) => item.id === conversation.id ? restarted : item))
    markStoryHistoryForReview(conversation.id, restarted.messages[0]?.id)
    setActiveId(restarted.participantIds?.[0] || restarted.characterId)
    setActiveConversationId(restarted.id)
    setNewConversationSourceId(null)
    setMessageMenuId(null)
    setMessageEditor(null)
    setDraft('')
    setChatError('')
    setReplyHelperState('idle')
    setComposerToolsOpen(false)
    setComposerExpanded(false)
    setConversationMenuId(null)
    setDrawer(null)
    requestChatLatestScroll(restarted.id)
    replacePage('chat')
  }

  const cloneConversation = (conversation: Conversation) => {
    const lastMessage = conversation.messages[conversation.messages.length - 1]
    if (!lastMessage || generationControllers.current.has(conversation.id)) return
    const forked = forkConversationAtMessage(conversation, lastMessage.id, currentConversationContext(conversation), crypto.randomUUID(), `${conversation.title} · 副本`)
    const copy = forked.conversation
    setConversations((current) => [...current, copy])
    setMemoryEntries((current) => ({ ...current, [copy.id]: forked.memories as MemoryEntry[] }))
    setActiveId(copy.characterId)
    setActiveConversationId(copy.id)
    requestChatLatestScroll(copy.id)
    setConversationMenuId(null)
    setDrawer(null)
    replacePage('chat')
  }

  const deleteConversation = (conversation: Conversation) => {
    if (!window.confirm(`删除“${conversation.title}”？\n\n这段对话会先移入回收站，之后仍可恢复。`)) return
    abortConversation(conversation.id)
    const trashEntry = createConversationTrashEntry(conversation, memoryEntries[conversation.id] || [], storyProjects.filter((project) => project.conversationIds.includes(conversation.id)).map((project) => project.id))
    setConversationTrash((current) => [trashEntry, ...current.filter((item) => item.conversation.id !== conversation.id)].slice(0, 50))
    const remaining = conversations.filter((item) => item.id !== conversation.id)
    setConversations(remaining)
    setMemoryEntries((current) => { const next = { ...current }; delete next[conversation.id]; return next })
    setStoryProjects((current) => current.map((project) => {
      if (!project.conversationIds.includes(conversation.id)) return project
      const checkpoints = { ...project.autoContinuity.lastProcessedAssistantMessageIds }
      delete checkpoints[conversation.id]
      return {
        ...project,
        conversationIds: project.conversationIds.filter((id) => id !== conversation.id),
        autoContinuity: { ...project.autoContinuity, needsReview: true, lastProcessedAssistantMessageIds: checkpoints, lastError: '绑定对话已删除，请复核驾驶舱。', lastSummary: undefined },
        updatedAt: Date.now(),
      }
    }))
    setConversationMenuId(null)
    if (activeConversation?.id === conversation.id) {
      // v425：删长剧情只接到另一段长剧情（删小手机只接小手机），不会跳进小手机列表。
      const sameKind = remaining.filter((item) => Boolean(item.phone) === Boolean(conversation.phone))
      const next = sameKind.slice().sort((a, b) => b.updatedAt - a.updatedAt)[0]
      if (next) {
        setActiveId(next.participantIds?.[0] || next.characterId)
        setActiveConversationId(next.id)
      } else {
        setActiveConversationId('')
        goHome()
      }
    }
  }

  const restoreConversationFromTrash = (entry: ConversationTrashEntry<MemoryEntry>) => {
    if (conversations.some((item) => item.id === entry.conversation.id)) { window.alert('这段对话已经在当前聊天列表中。'); return }
    let restored = restoreConversationTrashEntry(entry)
    // v390：原卡已删时，找库里同名的卡接回（单聊归属、幕后手记、对话记忆一起改挂）。
    const lostIds = [restored.conversation.characterId, ...(restored.conversation.participantIds || [])].filter((id, index, all) => all.indexOf(id) === index && !characters.some((character) => character.id === id))
    for (const lostId of lostIds) {
      const name = restored.conversation.archivedCharacters?.[lostId]?.name?.trim()
      const target = name ? characters.filter((character) => character.name.trim() === name) : []
      if (target.length === 1) restored = { ...restored, conversation: remapCharacterIdInConversation(restored.conversation, lostId, target[0].id) }
      else if (restored.conversation.kind !== 'group' && lostId === restored.conversation.characterId && characters.filter((character) => character.name.trim() && restored.conversation.title.includes(character.name.trim())).length === 1) restored = { ...restored, conversation: remapCharacterIdInConversation(restored.conversation, lostId, characters.find((character) => character.name.trim() && restored.conversation.title.includes(character.name.trim()))!.id) }
      else if (restored.conversation.kind !== 'group' && lostId === restored.conversation.characterId) { window.alert(name ? `“${name}”这张卡不在库里${target.length > 1 ? '（同名卡有好几张）' : ''}，先导入或只留一张同名卡，再来恢复。` : '这段对话的角色卡已不在库里，先导入角色卡再恢复。'); return }
    }
    setConversations((current) => [...current, restored.conversation])
    setMemoryEntries((current) => ({ ...current, [restored.conversation.id]: mergeLongMemoryLists(current[restored.conversation.id] || [], restored.memories) }))
    setStoryProjects((current) => current.map((project) => entry.storyProjectIds.includes(project.id) && !project.conversationIds.includes(restored.conversation.id)
      ? { ...project, conversationIds: [...project.conversationIds, restored.conversation.id], updatedAt: Date.now() }
      : project))
    setConversationTrash((current) => current.filter((item) => item.id !== entry.id))
    setActiveId(restored.conversation.participantIds?.[0] || restored.conversation.characterId)
    setActiveConversationId(restored.conversation.id)
    setConversationMenuId(null)
    replacePage('chat')
  }

  const permanentlyDeleteConversation = (entry: ConversationTrashEntry<MemoryEntry>) => {
    if (!window.confirm(`彻底删除“${entry.conversation.title}”？\n\n此操作不可恢复。`)) return
    setConversationTrash((current) => current.filter((item) => item.id !== entry.id))
  }

  const emptyConversationTrash = () => {
    if (!conversationTrash.length || !window.confirm(`清空回收站中的 ${conversationTrash.length} 段对话？\n\n此操作不可恢复。`)) return
    setConversationTrash([])
  }

  const recordCharacterCoreMemories = (config: MemoryConfig, targetConversation: Conversation, targetCharacter: Character, rawPayload: string, sourceMemoryId: string) => {
    if (config.autoCharacterMemory === false) {
      setAutoCharacterMemoryNotice({ characterId: targetCharacter.id, text: '自动提炼已关闭；长记忆仍会照常总结。' })
      return
    }

    const candidates = parseCharacterMemoryCandidates(rawPayload, { sourceMemoryId })
    if (!candidates.length) {
      setAutoCharacterMemoryNotice({ characterId: targetCharacter.id, text: '本轮没有发现需要固定的核心记忆。' })
      return
    }

    setConversations((current) => current.map((conversation) => conversation.id === targetConversation.id && (conversation.historyRevision || 0) === (targetConversation.historyRevision || 0)
      ? mergeConversationCharacterMemories(conversation, [targetCharacter.id], candidates)
      : conversation))
    setAutoCharacterMemoryNotice({ characterId: targetCharacter.id, text: '已在本次总结中自动检查 ' + candidates.length + ' 条核心记忆，并写入当前会话（重复内容已合并）。' })
  }

  const summarizeMemory = async (sourceMessages = messages, targetConversation = activeConversation, targetCharacter = activeCharacter) => {
    const identity = identityFor(targetConversation)
    const config = memoryConfigFor(targetCharacter.id)
    const targetRevision = targetConversation?.historyRevision || 0
    const summarizedCount = Math.min(targetConversation?.memorySummarizedCount || 0, sourceMessages.length)
    const scan = planMemoryScan(sourceMessages, summarizedCount)
    const pendingMessages = scan.pendingMessages
    if (!targetConversation) { setMemoryError('当前没有可总结的对话。'); setMemoryState('error'); return }
    if (!isApiChannelComplete(config.api)) { setMemoryError('记忆接口和当前聊天渠道都未配置完整。请先在 API 连接页填写当前渠道。'); setMemoryState('error'); return }
    if (pendingMessages.length < 2) { setMemoryError('新增消息不足 2 条，暂时没有内容可总结。'); setMemoryState('error'); return }
    if (memoryRunsRef.current.has(targetConversation.id)) return
    const memoryController = new AbortController()
    memoryRunsRef.current.set(targetConversation.id, memoryController)
    const scanIsCurrent = () => isMemoryScanCurrent(conversationsRef.current.find((item) => item.id === targetConversation.id), targetConversation, scan.scannedMessages)
    setMemoryState('summarizing')
    setMemoryError('')
    const scopeId = targetConversation.id
    const transcript = pendingMessages.map((item) => `${item.role === 'user' ? phoneAuthorName(item, identity.name, targetConversation.phone, { tag: true }) : characters.find((character) => character.id === item.characterId)?.name || targetCharacter.name}：${modelVisibleMessageText(item)}`).join('\n')
    const conversationMemories = memoriesForConversation(memoryEntries, scopeId, targetCharacter.id, targetRevision) as MemoryEntry[]
    const previous = [...conversationMemories.filter((item) => item.pinned), ...conversationMemories.filter((item) => !item.pinned).slice(-6)].map((item) => item.content).join('\n\n').slice(-12000)
    const memoryTargetCharacters = targetConversation.kind === 'group'
      // v433：群剧情的客串者不吃整群的核心记忆提炼（他只记自己在场的那段，走 extractCameoMemory）。
      ? [...new Set(targetConversation.participantIds || [])].filter((id) => !groupCameoOf(targetConversation, id)).map((id) => characters.find((character) => character.id === id)).filter(Boolean) as Character[]
      : [targetCharacter]
    const shouldExtractCharacterMemory = memoryTargetCharacters.some((character) => memoryConfigFor(character.id).autoCharacterMemory !== false)
    // v510 表格记忆：开关开着时，同一次总结请求顺带让模型输出表格改动（不新增请求）。
    // v511 群剧情（整群这一次总结）、小手机群聊 / 私聊（它们的自动 / 手动总结就是这一个请求）也挂上；每个对话一份表。
    const memoryTablesBasis = memoryTablesActive(targetConversation) ? normalizeMemoryTables(targetConversation.memoryTables) : null
    const tablesKind = memoryTablesKind(targetConversation)
    const tablesAltNames = tablesKind === 'phone-group' ? phoneAltNamesOf(targetConversation.phone) : []
    const tablesExtra = !memoryTablesBasis ? '' : tablesKind === 'group'
      ? memoryTablesGroupProtocol({ memberNames: memoryTargetCharacters.map((character) => character.name), cameoNames: [...new Set(targetConversation.participantIds || [])].filter((id) => groupCameoOf(targetConversation, id)).map((id) => characters.find((character) => character.id === id)?.name || '').filter(Boolean), userName: identity.name })
      : tablesKind === 'phone-group' || tablesKind === 'phone-dm'
        ? memoryTablesPhoneProtocol({ userName: identity.name, dm: tablesKind === 'phone-dm', altNames: tablesAltNames, heldNames: tablesKind === 'phone-group' ? heldIds(targetConversation.phone?.holding).map((id) => characters.find((character) => character.id === id)?.name || '').filter(Boolean) : [] })
        : ''
    const characterPrivateMemories = memoryTargetCharacters.flatMap((character) => memoriesForConversationCharacter(targetConversation, character)
      .map((item) => `- 【${character.name}｜${item.title}】${item.content}`)).join('\n').slice(-12000)
    const recordCoreMemoriesForConversation = (rawPayload: string, sourceMemoryId: string) => {
      if (targetConversation.kind !== 'group') {
        recordCharacterCoreMemories(config, targetConversation, targetCharacter, rawPayload, sourceMemoryId)
        return
      }
      const enabledTargetIds = new Set(memoryTargetCharacters
        .filter((character) => memoryConfigFor(character.id).autoCharacterMemory !== false)
        .map((character) => character.id))
      if (!enabledTargetIds.size) {
        setAutoCharacterMemoryNotice({ characterId: targetCharacter.id, text: '群内所有角色均已关闭自动提炼；长记忆仍会照常总结。' })
        return
      }
      const candidates = parseCharacterMemoryCandidates(rawPayload, { sourceMemoryId })
      if (!candidates.length) {
        setAutoCharacterMemoryNotice({ characterId: targetCharacter.id, text: '本轮没有提炼出可同步到本群的已确认核心事实。' })
        return
      }
      setConversations((current) => current.map((conversation) => conversation.id === targetConversation.id && isMemoryScanCurrent(conversation, targetConversation, scan.scannedMessages)
        ? mergeConversationCharacterMemories(conversation, enabledTargetIds, candidates)
        : conversation))
      setAutoCharacterMemoryNotice({ characterId: targetCharacter.id, text: `已提炼 ${candidates.length} 条核心记忆，并同步到本群 ${enabledTargetIds.size} 位角色（不会带入其他会话）。` })
    }
    try {
      let rawContent = ''
      const summaryCompletion = await completeChat({
        api: config.api,
        temperature: 0.2,
        topP: 1,
        maxTokens: 4000,
        streaming: false,
        signal: memoryController.signal,
        onDelta: (delta) => { rawContent += delta },
        messages: [
          { role: 'system', content: config.summaryPrompt + (shouldExtractCharacterMemory ? '\n\n' + characterMemorySummaryProtocol : '') + (memoryTablesBasis ? '\n\n' + MEMORY_TABLES_PROTOCOL + (tablesExtra ? '\n' + tablesExtra : '') : '') },
          { role: 'user', content: (targetConversation.kind === 'group' ? '群聊成员：' + memoryTargetCharacters.map((character) => character.name).join('、') : '角色：' + targetCharacter.name) + '\n用户：' + identity.name + '\n已有长期记忆（仅供查重）：\n' + (previous || '暂无') + '\n\n已有角色私有核心记忆（仅供查重与识别更新）：\n' + (characterPrivateMemories || '暂无') + '\n\n本次新增对话（只总结这一段）：\n' + transcript + (targetConversation.phone ? '' : '\n\n分工提醒：长剧情里核心记忆负责已确认的事实、关系与状态，压缩摘要负责整体剧情线。本总结写这一段的经过与细节；上面核心记忆里已经写过的事实一句带过即可，不要整段照抄，有新进展就写新进展。') + (memoryTablesBasis ? '\n\n当前表格记忆（行号按这里算；只输出改动 ops）：\n' + memoryTablesForModel(memoryTablesBasis, { altNames: tablesAltNames, userName: identity.name }) : '') },
        ],
      })
      if (summaryCompletion.finishReason === 'length' || summaryCompletion.finishReason === 'max_tokens') throw new Error('记忆总结达到输出上限，未保存不完整总结；请缩小总结范围或更换模型。')
      if (!scanIsCurrent()) throw new Error('总结期间剧情已改写，本次结果未写入；请重新总结当前正文。')
      rawContent = rawContent.trim()
      if (!rawContent) throw new Error('empty memory')
      // v510：先拆出表格改动区块（不让它混进长期记忆正文）；读不出 / 被截断 → 旧表不动。
      const tableSplit = splitMemoryTableOps(rawContent)
      const { summary: content, coreMemoryPayload: inlineCoreMemoryPayload } = splitCharacterMemorySummary(tableSplit.text)
      const tableOps = memoryTablesBasis && tableSplit.found ? parseMemoryTableOps(tableSplit.payload) : null
      const lastScannedId = pendingMessages[pendingMessages.length - 1]?.id
      const recordMemoryTables = () => {
        if (!memoryTablesBasis || !tableOps?.length) return
        setConversations((current) => current.map((item) => {
          if (item.id !== targetConversation.id || !isMemoryScanCurrent(item, targetConversation, scan.scannedMessages) || !memoryTablesActive(item)) return item
          const before = normalizeMemoryTables(item.memoryTables)
          const result = applyMemoryTableOps(before, tableOps, { basis: memoryTablesBasis, sourceMessageId: lastScannedId })
          // v511 记下改之前那份：撤回到这里 / 分叉回到这之前时能回滚。
          return result.changed ? { ...item, memoryTables: withMemoryTableSnapshot(before, result.tables, lastScannedId) } : item
        }))
      }
      if (memoryTablesBasis && tableSplit.found && !tableOps) console.warn('表格记忆改动读不出，保留旧表', tableSplit.payload.slice(0, 200))
      // v365：存之前先去掉压缩摘要里已经写过的句子（第 8 条）——长期记忆和压缩摘要
      // 都是从同一批旧消息提炼的，同一件事常被写两遍；整段都被盖住就按“无新增”走。
      const validContextSummary = targetConversation.contextSummary && (targetConversation.contextSummaryRevision || 0) === targetRevision ? targetConversation.contextSummary : ''
      const deduped = stripSummaryCovered(content || '', validContextSummary)
      const summaryContent = deduped.text || '无新增长期记忆'
      const sourceMemoryId = 'memory-scan-' + targetConversation.id + '-' + targetRevision + '-' + scan.end
      let coreMemoryPayload = inlineCoreMemoryPayload
      if (shouldExtractCharacterMemory && !hasCompleteCoreMemoryPayload(coreMemoryPayload)) {
        try {
          let extractionPayload = ''
          const extractionCompletion = await completeChat({
            api: config.api,
            temperature: 0.1,
            topP: 1,
            maxTokens: 3000,
            streaming: false,
            signal: memoryController.signal,
            onDelta: (delta) => { extractionPayload += delta },
            messages: [
              { role: 'system', content: characterMemoryExtractionPrompt },
              { role: 'user', content: (targetConversation.kind === 'group' ? '这些事实属于同一群聊的共用剧情连续性，群聊成员为：' + memoryTargetCharacters.map((character) => character.name).join('、') + '。请保留各事实的知情者、未知者与证据来源。后台连续性不代表所有角色都知情，角色的私下经历或心理不得变成全员已知。' : '当前角色：' + targetCharacter.name) + '\n\n已有角色私有核心记忆（仅供查重）：\n' + (characterPrivateMemories || '暂无') + '\n\n刚生成的本轮长期记忆总结：\n' + summaryContent },
            ],
          })
          if (extractionCompletion.finishReason === 'length' || extractionCompletion.finishReason === 'max_tokens') throw new Error('核心记忆提炼未完成，保留普通总结')
          coreMemoryPayload = extractionPayload.trim()
        } catch (error) {
          console.warn('独立核心记忆提炼失败，仍保留普通长期记忆总结', error)
        }
      }
      if (!scanIsCurrent()) throw new Error('总结期间剧情已改写，本次结果未写入；请重新总结当前正文。')
      if (/^无新增长期记忆[。！!]?$/.test(summaryContent)) {
        recordCoreMemoriesForConversation(coreMemoryPayload, sourceMemoryId)
        recordMemoryTables()
        setConversations((current) => current.map((item) => item.id === targetConversation.id && isMemoryScanCurrent(item, targetConversation, scan.scannedMessages) ? { ...item, memorySummarizedCount: scan.end } : item))
        setMemoryState('ok')
        return
      }
      const entry: MemoryEntry = { id: crypto.randomUUID(), createdAt: Date.now(), title: `${new Date().toLocaleDateString()} · 新增 ${pendingMessages.length} 条`, content: summaryContent, sourceCount: pendingMessages.length, historyRevision: targetRevision }
      if (!scanIsCurrent()) throw new Error('总结期间剧情已改写，本次结果未写入；请重新总结当前正文。')
      setMemoryEntries((current) => {
        if (!scanIsCurrent()) return current
        const latest = memoriesForConversation(current, scopeId, targetCharacter.id, targetRevision) as MemoryEntry[]
        const nextEntries = [...latest.filter((item) => item.pinned), ...[...latest.filter((item) => !item.pinned), entry].slice(-config.maxEntries)]
        return replaceConversationMemories(current, scopeId, targetCharacter.id, targetRevision, nextEntries) as MemoryEntryMap
      })
      recordCoreMemoriesForConversation(coreMemoryPayload, entry.id)
      recordMemoryTables()
      setConversations((current) => current.map((item) => item.id === targetConversation.id && isMemoryScanCurrent(item, targetConversation, scan.scannedMessages) ? { ...item, memorySummarizedCount: scan.end } : item))
      setMemoryState('ok')
    } catch (error) {
      console.error('记忆总结失败', error)
      setMemoryError(error instanceof Error ? error.message : '记忆总结失败，请检查当前聊天渠道或稍后重试。')
      setMemoryState('error')
    } finally {
      if (memoryRunsRef.current.get(targetConversation.id) === memoryController) memoryRunsRef.current.delete(targetConversation.id)
      if (memoryRunsRef.current.size) setMemoryState('summarizing')
    }
  }

  const rebuildMemoryFromConversation = () => {
    if (!activeConversation) {
      setMemoryError('当前没有可重新总结的对话。')
      setMemoryState('error')
      return
    }
    const resetConversation: Conversation = { ...activeConversation, memorySummarizedCount: 0 }
    setConversations((current) => current.map((conversation) => conversation.id === resetConversation.id
      ? { ...conversation, memorySummarizedCount: 0 }
      : conversation))
    setMemoryError('')
    setMemoryState('idle')
    void summarizeMemory(resetConversation.messages, resetConversation, activeCharacter)
  }

  const generateReplyHelperDraft = async () => {
    if (!activeConversation || replyHelperState === 'generating' || generatingIds.includes(activeConversation.id)) return
    const baseChannel = apiChannels.find((item) => item.id === replyHelperApiId) || api
    const helperApi = withApiModel(baseChannel, replyHelperModelName || baseChannel.modelName)
    if (!helperApi.baseUrl.trim() || !helperApi.apiKey.trim() || !helperApi.modelName.trim()) {
      setChatError('AI 帮答 API 尚未配置完整，请在「AI 帮答设置」中选择渠道和模型。')
      return
    }

    const project = selectConversationStoryProject(storyProjects, activeConversation.id)
    const authorOf = (message: Message) => message.role === 'user' ? phoneAuthorName(message, identity.name, activeConversation.phone) : messageCharacterName(message)
    const hasValidContextSummary = Boolean(activeConversation.contextSummary && (activeConversation.contextSummaryRevision || 0) === (activeConversation.historyRevision || 0))
    const replyHistory = uncompressedMessages(messages, activeConversation.compressedUntil, hasValidContextSummary)
    const promptMessages = buildReplyHelperMessages({
      userName: identity.name,
      userDescription: identity.description,
      conversationTitle: activeConversation.title,
      characterCard: buildReplyHelperCardBrief(activeCharacter, identity.name),
      currentDraft: draft,
      contextSummary: hasValidContextSummary ? activeConversation.contextSummary : undefined,
      recentMessages: replyHistory.slice(-Math.min(30, memoryLength)).map((message) => ({ author: authorOf(message), text: message.text })),
      project: project && !project.autoContinuity.needsReview ? {
        title: project.title,
        worldBackground: project.worldBackground || project.summary,
        currentTime: project.cockpit.currentTime,
        currentLocation: project.cockpit.currentLocation,
        relationshipStage: project.cockpit.relationshipStage,
        presentCharacters: project.cockpit.presentCharacterIds.map((id) => characters.find((character) => character.id === id)?.name || id),
        publicEvidence: project.cockpit.evidence.filter((item) => item.visibility === 'public').map((item) => ({ title: item.title, detail: item.detail })),
      } : undefined,
    })

    setReplyHelperState('generating')
    setChatError('')
    let output = ''
    const controller = new AbortController()
    replyHelperAbortRef.current = controller
    // 90 秒还没起草好就自动放弃，免得一直转
    const timeout = window.setTimeout(() => controller.abort(), 90_000)
    try {
      await completeChat({
        api: helperApi,
        messages: promptMessages,
        temperature: .75,
        topP: .95,
        maxTokens: REPLY_HELPER_MAX_TOKENS,
        streaming: false,
        signal: controller.signal,
        onDelta: (delta) => { output += delta },
      })
      if (controller.signal.aborted) return
      const nextDraft = cleanReplyHelperDraft(output)
      if (!nextDraft) throw new Error('模型没有生成可用草稿')
      setDraft(nextDraft)
      setComposerToolsOpen(false)
      window.requestAnimationFrame(() => composerRef.current?.focus())
    } catch (error) {
      if (replyHelperAbortRef.current !== controller) return
      setChatError(controller.signal.aborted ? 'AI 帮答：等了 90 秒还没回，已停止，可以再试一次。' : `AI 帮答：${error instanceof Error ? error.message : '生成失败'}`)
    } finally {
      window.clearTimeout(timeout)
      if (replyHelperAbortRef.current === controller) {
        replyHelperAbortRef.current = null
        setReplyHelperState('idle')
      }
    }
  }

  const currentConversationContext = (conversation: Conversation) => {
    const project = selectConversationStoryProject(storyProjects, conversation.id)
    const memberIds = conversation.kind === 'group' ? conversation.participantIds || [] : [conversation.characterId]
    const projectContext = project && !project.autoContinuity.needsReview
      ? Object.fromEntries(memberIds.map((id) => [id, buildStoryProjectPrompt({ project, speakerId: id, characters })]))
      : conversation.projectContextSnapshot || {}
    return captureConversationContext(conversation, memoriesForConversation(memoryEntries, conversation.id, conversation.characterId, conversation.historyRevision || 0), projectContext)
  }

  /** v429：幕后手记的「谁演谁」——群里除了他自己和导演，其他成员都是独立卡（自己演）。 */
  const backstageCastFor = (conversation: Conversation, speakerId: string) => {
    const nameOf = (id: string) => characters.find((item) => item.id === id)?.name || ''
    // v441：长剧情单聊有客串者时，主角和其他客串者也都是独立卡。
    if (conversation.kind !== 'group') {
      const cameoIds = (conversation.cameos || []).map((cameo) => cameo.characterId)
      if (!cameoIds.length) return { independentNames: [] as string[], directorName: '' }
      return { independentNames: [...new Set([conversation.characterId, ...cameoIds])].filter((id) => id && id !== speakerId).map(nameOf).filter(Boolean), directorName: '' }
    }
    const directorId = conversation.directorCharacterId || ''
    return {
      independentNames: (conversation.participantIds || []).filter((id) => id !== speakerId && id !== directorId).map(nameOf).filter(Boolean),
      directorName: directorId ? nameOf(directorId) : '',
    }
  }

  const prepareAssistantRequest = (conversation: Conversation, nextMessages: Message[], speaker: Character, requestOptions: AssistantRequestOptions = {}) => {
    const identity = identityFor(conversation)
    const isPhone = Boolean(conversation.phone)
    // v432 拉客串：只在长剧情单聊。selfCameo = 这次开口的是客串者；cameoMulti = 本剧现在有客串者（在场或说过话）。
    const cameoHere = !isPhone && canHostCameos(conversation) && !(conversation.directorCharacterId && speaker.id === conversation.directorCharacterId)
    // v433 群剧情拉客串：客串者是群成员 + 客串标记；没有客串标记时 groupCameoHere = false，群剧情请求逐字不变。
    const groupCameoHere = !isPhone && canHostGroupCameos(conversation) && !(conversation.directorCharacterId && speaker.id === conversation.directorCharacterId) && groupCameoActive({ ...conversation, messages: nextMessages }, characters)
    const groupSelfCameo = groupCameoHere ? groupCameoOf(conversation, speaker.id) : undefined
    const groupCameoWorld = groupSelfCameo ? groupCameoWorldCard(conversation, characters) : undefined
    const selfCameo = cameoHere ? cameoOf(conversation, speaker.id) : groupSelfCameo
    const cameoMulti = cameoHere && (Boolean(selfCameo) || cameoActive({ ...conversation, messages: nextMessages }, characters))
    const cameoMain = cameoMulti ? characters.find((item) => item.id === conversation.characterId) || speaker : undefined
    const capturedTemporaryPlot = selfCameo ? undefined : captureTemporaryPlot(conversation, Boolean(requestOptions.explicitlyMentioned), speaker.id)
    const capturedCharacter = groupSelfCameo && groupCameoWorld ? cameoCharacterCard(speaker, groupCameoWorld, conversation) : selfCameo && cameoMain ? cameoCharacterCard(speaker, cameoMain, conversation) : {
      ...(isPhone ? phoneCharacter(speaker) : speaker),
      characterMemory: memoriesForConversationCharacter(conversation, speaker),
    }
    const memoryOwnerId = groupSelfCameo ? capturedCharacter.id : selfCameo ? conversation.characterId : capturedCharacter.id
    const capturedMemoryConfig = memoryConfigFor(memoryOwnerId)
    const capturedMemories = (requestOptions.contextOverride?.memories ?? memoriesForConversation(memoryEntries, conversation.id, memoryOwnerId, conversation.historyRevision || 0)) as MemoryEntry[]
    const isGroup = conversation.kind === 'group'
    const isDirector = Boolean(conversation.directorCharacterId && speaker.id === conversation.directorCharacterId)
    const statusProtocol = !isDirector && !isPhone && !selfCameo ? getStatusProtocol(capturedCharacter) : { tag: '', fields: [] }
    const statusTag = statusProtocol.tag
    const requiresCharacterStatus = Boolean(statusTag)
    const groupNames = (conversation.participantIds || []).map((id) => characters.find((item) => item.id === id)?.name).filter((name): name is string => Boolean(name))
    const storyProject = selectConversationStoryProject(storyProjects, conversation.id)
    const storyProjectContext = requestOptions.contextOverride
      ? projectContextFromSnapshot(requestOptions.contextOverride.projectContext, speaker.id)
      : storyProject && !storyProject.autoContinuity.needsReview
      ? buildStoryProjectPrompt({ project: storyProject, speakerId: speaker.id, characters })
      : projectContextFromSnapshot(conversation.projectContextSnapshot, speaker.id)
    const sceneContinuityAnchor = isPhone ? '' : findLatestSceneContinuityAnchor(nextMessages)
    const actorContinuityAnchor = isGroup && !isPhone ? findLatestActorContinuityAnchor(nextMessages, speaker.id, speaker.name) : ''
    // v474 她点给他的外卖送到了、他还没反应过：这一轮带一句私下说明，回复成功后记为已反应。
    const takeoutDelivered = isPhone ? pendingDeliveredToMe(nextMessages, speaker.id, Date.now()) : []
    const phoneAvatarPeople: AvatarPerson[] = isPhone ? [...(conversation.phone?.dm ? [speaker] : (conversation.participantIds || []).map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]).map((member) => ({ id: member.id, name: member.name, avatar: member.avatar })), { id: 'user', name: identity.name, avatar: phoneIdentity.avatar }] : []
    const phonePreset = isPhone ? (() => {
      const members = (conversation.participantIds || []).map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]
      // 私聊：TA 群里的每个人的剧情档案和人设都看得到（大家互相透明）。
      const dmMates = conversation.phone?.dm ? [...new Set(conversations.filter((item) => item.phone && !item.phone.dm && item.participantIds?.includes(speaker.id)).flatMap((item) => item.participantIds || []))].filter((id) => id !== speaker.id).map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[] : []
      const bindingsOf = (memberId: string) => {
        const own = phoneBoundIds(conversation.phone, memberId)
        if (own.length) return own
        const other = conversations.find((item) => item.phone && !item.phone.dm && phoneBoundIds(item.phone, memberId).length)
        return other ? phoneBoundIds(other.phone, memberId) : []
      }
      const sources = [...members, ...dmMates].flatMap((member): PhoneArchiveSource[] => {
        const bounds = bindingsOf(member.id).map((id) => conversations.find((item) => item.id === id)).filter(Boolean) as Conversation[]
        if (!bounds.length) return [{ character: member, conversation: undefined, characterMemories: [], longMemories: [] }]
        return bounds.map((bound, index) => ({
          character: member,
          conversation: bound,
          characterMemories: memoriesForConversationCharacter(bound, member),
          longMemories: memoriesForConversation(memoryEntries, bound.id, member.id, bound.historyRevision || 0) as MemoryEntry[],
          extra: index > 0,
        }))
      })
      const nameOf = (message: Message) => characters.find((item) => item.id === message.characterId)?.name || members[0]?.name || '角色'
      // v485 瘦身：最近 8 条里提到谁，才推谁的完整人设和档案。
      const phoneFullIds = recentlyMentionedIds([...members, ...dmMates].filter((member) => member.id !== speaker.id), nextMessages.slice(-8).map((message) => message.text || ''))
      const phoneFullNames = new Set([...members, ...dmMates].filter((member) => phoneFullIds.has(member.id)).map((member) => member.name))
      const slimBg = (text: string) => slimPhoneGroupBackground(text, [...members, ...dmMates].map((member) => member.name), phoneFullNames)
      const realWorld = [(() => { try { return buildPhoneRealWorldNote(new Date(), JSON.parse(localStorage.getItem('weijing.phoneWeather') || 'null')) } catch { return buildPhoneRealWorldNote(new Date()) } })(), (() => { const web = phoneWebNoteRef.current; return web && web.conversationId === conversation.id && Date.now() - web.at < 5 * 60 * 1000 ? web.note : '' })(), (conversation.phone?.forumSyncOff ? '' : buildForumLiveNote({ threads: forumThreadsRef.current, memberIds: members.map((member) => member.id), speakerId: speaker.id, nameOf: (id) => id === 'user' ? identity.name : characters.find((item) => item.id === id)?.name || '已离开的角色', fresh: conversation.phone?.dm ? undefined : forumFreshThreadIds(nextMessages) })), (() => { try { return buildPhoneLockBreachNote(JSON.parse(localStorage.getItem('weijing.phoneLockBreach') || 'null'), Date.now(), identity.name) } catch { return '' } })()].filter(Boolean).join('\n')
      // 群世界观是建群时生成的；后来加进来的人，现场补上他的人设，免得别人不认识。
      const missingMates = conversation.phone?.dm ? [] : members.filter((member) => !(conversation.theaterWorldBackground || '').includes(`【${member.name}`))
      const mateBackground = missingMates.length ? `【补充成员人设】\n${slimBg(buildPhoneGroupBackground(missingMates)).split('\n\n').slice(1).join('\n\n')}` : ''
      const dmBackground = dmMates.length ? `【群友们的人设与世界观】（大家互相透明，你都知道）\n${slimBg(buildPhoneGroupBackground(dmMates)).split('\n\n').slice(1).join('\n\n')}` : ''
      const dmPeek = conversation.phone?.dm ? buildDmGroupPeek(conversations, speaker.id, (message) => message.role === 'user' ? phoneAuthorName(message, identity.name, undefined, { tag: true }) : characters.find((item) => item.id === message.characterId)?.name || '群友') : ''
      const privateDmMemory = conversation.phone?.dm ? '' : buildGroupDmPeek(conversations, speaker.id, speaker.name, identity.name)
      // v201：私聊里他也记得幕后手记里和她聊过的话（跨剧本，最近几段，约 700 字封顶）。
      const backstageDmMemory = conversation.phone?.dm ? buildBackstageDmMemory(conversations.filter((item) => !item.phone && item.backstageNotebook), speaker.id, speaker.name, identity.name) : ''
      // v365：群聊里他也记得各本幕后手记里的真心话（打通三处；私聊已有上面的 backstageDmMemory，窗口记忆已有 persona note，都不重复带）。
      const channelBackstage = conversation.phone?.dm ? '' : channelDigestFor(speaker.id, ['phone', 'persona-window'])
      const funNote = conversation.phone?.dm ? `【拍一拍】看到「👋 ${identity.name} 拍了拍 …」就是她拍了你一下，接住它；你也可以单独一行写【拍一拍：${identity.name}】拍她。偶尔用。\n${buildRedPacketNote(readRedPackets(), conversation.id, speaker.id, Date.now(), true)}`.trim() : `【拍一拍】看到「👋 某人 拍了拍 @你」就是有人拍了你，要接话；你也可以在消息最后单独一行写【拍一拍：名字】拍一个群友（他会马上出来回你）或拍${identity.name}。偶尔用，别每条都拍。\n${buildRedPacketNote(readRedPackets(), conversation.id, speaker.id, Date.now())}`
      // v447 表情回应：每个发言者都能给她最新那条贴一个。
      const reactNote = reactionModelNote(identity.name)
      // v448 AI 管理员：只给管理员本人加一段。
      // v453 小剧场：读最新的（这一轮开始后才开演 / 落幕也算）。演员拿【小剧场】说明；戏里不给管理员说明。
      const theater = conversation.phone?.dm ? null : liveTheater(conversation.id)
      const theaterNote = theater && theater.castIds.includes(speaker.id) ? buildPhoneTheaterBlock({ theater, speakerName: speaker.name, castNames: theater.castIds.map((id) => characters.find((item) => item.id === id)?.name || '').filter(Boolean), audienceNames: members.filter((member) => !theater.castIds.includes(member.id)).map((member) => member.name), userName: identity.name, joinedNames: Object.keys(theater.entered || {}).filter((id) => theater.castIds.includes(id)).map((id) => characters.find((item) => item.id === id)?.name || '').filter(Boolean), justJoined: theaterJustJoined(theater, speaker.id, nextMessages) }) : ''   // v461 中途上场的人 / 刚上场先入场
      const theaterAfter = conversation.phone?.dm || theater ? '' : buildPhoneTheaterAfterNote(conversationsRef.current.find((item) => item.id === conversation.id)?.phone?.theaters, Date.now(), { nameOf: (id) => characters.find((item) => item.id === id)?.name || '群友', userName: identity.name })
      const groupAdmins = conversation.phone?.dm || theater ? [] : phoneAdminIds(conversation.phone?.admins, conversation.participantIds)
      // v450 愿望板：也只给管理员本人——怎么【记下】+ 板上已经有的（别重复记）。
      const adminNote = groupAdmins.includes(speaker.id) ? [buildPhoneAdminNote(identity.name, groupAdmins.filter((id) => id !== speaker.id).map((id) => characters.find((item) => item.id === id)?.name || '').filter(Boolean)), buildPhoneWishNote(identity.name), buildPhoneWishBoardNote(conversation.phone?.wishes)].filter(Boolean).join('\n') : ''
      const noticeNote = conversation.phone?.dm ? `${funNote}\n${reactNote}` : [funNote, adminNote, reactNote, theaterAfter, theaterNote, buildNoticeNote(activeNotice(conversation.phone?.notice), identity.name), (() => { const story = phoneStoryNoteRef.current; return story && story.conversationId === conversation.id ? story.note : '' })()].filter(Boolean).join('\n\n')
      // v482 大家看得到彼此的头像：每张头像看一次写成一句描述，这里只带文字。
      const avatarNote = buildAvatarLooksNote(phoneAvatarPeople, readAvatarLooks())
      const pointsNote = buildPointsNote(readPoints(), [...members, ...dmMates].map((member) => ({ id: member.id, name: member.name })), identity.name)
      const giftNote = buildPhoneGiftMemoryNote(readPhoneGifts(), speaker.id, identity.name)
      const scheduleNote = scheduleEnabled ? scheduleContextWithEditHint(findSchedule(speaker.id, beijingDate()) || ({ charId: speaker.id, date: beijingDate(), items: [], createdAt: Date.now() } as DaySchedule)) : ''
      const shopNote = buildShopNote(readShop(), readPoints(), { id: speaker.id, name: speaker.name }, [...members, ...dmMates].map((member) => ({ id: member.id, name: member.name })), identity.name, Date.now()) + '\n' + wishPoolNote(speaker, identity.name) + '\n' + TRANSFER_NOTE(identity.name, !conversation.phone?.dm && Boolean(buildPhoneAltsNote({ phone: conversationsRef.current.find((item) => item.id === conversation.id)?.phone ?? conversation.phone, userName: identity.name, history: nextMessages.slice(-80) }))) + '\n' + buildTakeoutNote({ speakerId: speaker.id, userName: identity.name, points: readPoints(), messages: nextMessages, now: Date.now() }) + (scheduleNote ? '\n' + scheduleNote : '') + (!conversation.phone?.dm && !readBigTwo(conversation.phone?.bigTwo) && !readUndercover(conversation.phone?.undercover) && !recentGameInvite(nextMessages, Date.now()) && (conversation.participantIds || []).length >= 3 ? '\n' + buildGameInviteNote(identity.name) : '') + (takeoutDelivered.length ? '\n' + buildTakeoutDeliveredNote(takeoutDelivered.map((message) => message.takeout!), identity.name) : '') + phoneStageNameNote(identities.map((item) => item.name), identity.name)
      return [conversation.phone?.dm ? phoneDmRules(speaker.name, identity.name) : phoneModeRules(speaker.name, members.map((member) => member.name), identity.name, { allowQuit: conversation.phone?.allowQuit, allowKick: conversation.phone?.allowKick, allowForumShare: conversation.phone?.allowForumShare }), buildPhoneAltsNote({ phone: conversationsRef.current.find((item) => item.id === conversation.id)?.phone ?? conversation.phone, userName: identity.name, history: nextMessages.slice(-80) }), realWorld, avatarNote, noticeNote, pointsNote, shopNote, giftNote, mateBackground, dmBackground, dmPeek, privateDmMemory, backstageDmMemory, channelBackstage, buildPhoneArchive(sources, speaker.id, identity.name, (message) => (message.characterId && characters.find((item) => item.id === message.characterId)?.name) || sources.find((source) => source.conversation?.messages.includes(message))?.character.name || nameOf(message), collectPhoneCameos({ members: [...members, ...dmMates], boundIds: bindingsOf, conversations, characters, userName: identity.name }), phoneFullIds),
        // 人格窗口 → 小手机：只给正在说话的这个角色，群里其他人看不到。自动按角色 id 匹配，外加手动绑定的（只取跟说话人对应的）。
        (() => {
          if (!isPersonaStoreHydrated()) return ''
          const state = getPersonaState()
          const isDm = Boolean(conversation.phone?.dm)
          const notes: string[] = []
          const seen = new Set<string>()
          const pushNote = (characterId: string) => {
            if (seen.has(characterId)) return
            seen.add(characterId)
            const note = buildPersonaWindowNoteForPhone(state, characterId, { char: speaker.name, user: identity.name }, 2400, isDm)
            if (note) notes.push(note)
          }
          // 手动绑定的优先（只取跟当前说话人对应的那个人格）
          for (const pid of conversation.boundPersonaIds || []) {
            const persona = state.personas.find((p) => p.id === pid)
            if (persona?.characterId && persona.characterId === speaker.id) pushNote(persona.characterId)
          }
          // 自动匹配说话的角色
          pushNote(speaker.id)
          return notes.join('\n\n')
        })(),
        // v472 她上次在这里说话之后去过他的独立窗口：只给他本人一条私下提示。
        (() => {
          if (!isPersonaStoreHydrated()) return ''
          const userTurns = nextMessages.filter((message) => message.role === 'user' && !message.phoneNotice && !message.asAlt)
          const latest = userTurns[userTurns.length - 1]
          if (!latest) return ''
          const until = messageTime(latest) ?? Date.now()
          const since = lastUserTime(nextMessages.slice(0, nextMessages.indexOf(latest)))
          const windowMessages = getPersonaState().personas.filter((persona) => persona.characterId === speaker.id).flatMap((persona) => persona.threads.flatMap((thread) => thread.messages))
          return personaVisitNote(windowMessages, since, until, { char: speaker.name, user: identity.name }, Boolean(conversation.phone?.dm))
        })()].filter(Boolean).join('\n\n')
    })() : ''
    const sanitizedHistory = (isPhone ? phonePromptHistory(nextMessages, memoryLength).filter((message) => !conversation.phone?.dm || message.role === 'user' || !message.characterId || message.characterId === speaker.id) : nextMessages).flatMap((message) => {
      const fromDirector = message.role === 'assistant' && message.characterId === conversation.directorCharacterId
      const text = fromDirector ? sanitizeAssistantOutput(message.text, { director: true }) : message.text
      if ((fromDirector || (isPhone && message.role === 'assistant')) && !text.trim()) return []
      // v444：引用发给模型时带整段原文，不再只有 80 字。
      if (isPhone && message.quote) return [{ ...message, text, quote: expandQuoteForPrompt(message.quote, nextMessages.filter((item) => String(item.id) === message.quote!.messageId).map((item) => ({ id: item.id, text: item.role === 'assistant' ? cleanPhoneOutput(item.text) : item.text }))) || undefined }]
      return [{ ...message, text }]
    })
    const hasValidContextSummary = Boolean(conversation.contextSummary && (conversation.contextSummaryRevision || 0) === (conversation.historyRevision || 0))
    let promptStats: { memoryCount: number; historyCount: number; historyTokens?: number; evictedCount?: number; evictedKeys?: string[] } = { memoryCount: 0, historyCount: 0 }
    let promptMessages = buildChatPrompt({
      mode: isPhone ? 'phone' : 'story',
      onDiagnostics: (stats) => { promptStats = stats },
      character: capturedCharacter,
      user: identity,
      // Group chat: only the speaker's own past replies are "assistant". Every other
      // member's reply is sent as a labelled user-side turn, so the model never
      // mistakes 陆屿's lines for its own and keeps writing as him.
      messages: sanitizedHistory.map((message) => {
        // 引用前缀只给小手机；剧情聊天里即使有旧数据也不带。
        if (!isPhone && message.quote) { const { quote: _quote, ...rest } = message; void _quote; return rest }
        // v432：有客串者时，别人（主角/其他客串者）的发言标成别人的，和群戏一样不让模型接着演。
        if (cameoMulti && cameoMain && message.role === 'assistant') {
          const author = cameoAuthorId(message, conversation)
          if (author === speaker.id) return message
          const authorIsMain = author === conversation.characterId
          return { ...message, promptRole: 'user' as const, text: `${cameoOtherLabel(authorIsMain ? cameoMain.name : characters.find((item) => item.id === author)?.name || '客串者', authorIsMain)}\n${message.text}` }
        }
        // v489 她的「其他身份」（真人马甲）：署马甲的名字，像另一个真人群友，不提她本人。
        if (isPhone && !conversation.phone?.dm && message.role === 'user' && message.asAlt) return { ...message, text: phoneAltPromptText(message, conversationsRef.current.find((item) => item.id === conversation.id)?.phone ?? conversation.phone) }
        if (!isGroup || message.role !== 'assistant') return message
        if (message.characterId === speaker.id) return message
        return { ...message, promptRole: 'user' as const, text: `【${messageCharacterName(message, conversation)}｜其他成员的发言，不是你写的，不要接着演他】\n${message.text}` }
      }),
      preset: isPhone
        ? [enabledPresetText(presetSections, 'phone'), phonePreset].filter(Boolean).join('\n\n')
        : [enabledPresetText(presetSections, 'story'), selfCameo && cameoMain && `【客串发言边界｜最高优先级】\n本轮你只能扮演客串的 ${speaker.name}。这是 ${cameoMain.name} 的长剧情；不得替用户发言、行动或思考；不得代替 ${cameoMain.name} 或其他客串者说话、行动或决定。你可以观察并回应他们，但本轮输出只能属于 ${speaker.name}。`, isGroup && `【群聊发言边界｜最高优先级】\n本轮你只能扮演 ${speaker.name}。群聊成员为：${groupNames.join('、')}。不得替用户发言、行动或思考；不得代替其他群聊角色说话、行动或决定。你可以观察并回应其他成员，但本轮输出只能属于 ${speaker.name}。`].filter(Boolean).join('\n\n'),
      globalWorldbook: worldbook,
      theaterWorldBackground: isPhone && !conversation.phone?.dm ? (() => {
        // v485 瘦身：群综合世界观里只有最近被提到的人保留完整人设。
        const people = (conversation.participantIds?.length ? conversation.participantIds : [conversation.characterId]).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))
        const full = recentlyMentionedIds(people.filter((person) => person.id !== speaker.id), nextMessages.slice(-8).map((message) => message.text || ''))
        return slimPhoneGroupBackground(conversation.theaterWorldBackground || '', people.map((person) => person.name), new Set(people.filter((person) => full.has(person.id)).map((person) => person.name)))
      })() : conversation.theaterWorldBackground || '',
      storyProjectContext: isPhone ? '' : storyProjectContext,
      sceneContinuityAnchor,
      actorContinuityAnchor,
      memory: { entries: capturedMemories, injectPosition: capturedMemoryConfig.injectPosition, injectPrompt: capturedMemoryConfig.injectPrompt },
      memoryLength,
      historyTokenBudget,
      speakerName: (message) => message.role === 'user' ? identity.name : cameoMulti && cameoMain ? (cameoAuthorId(message as Message, conversation) === speaker.id ? speaker.name : `〔${cameoAuthorId(message as Message, conversation) === conversation.characterId ? cameoMain.name : messageCharacterName(message as Message, conversation)}〕`) : !isGroup || (message as Message).characterId === speaker.id ? speaker.name : `〔${messageCharacterName(message as Message, conversation)}〕`,
      evictedRecall: isPhone || isDirector ? undefined : { ledger: evictedRecallLedgerRef.current.get(conversation.id), turn: nextMessages.filter((message) => message.role === 'user').length, semantic: requestOptions.semanticScores?.messages, coreSemantic: requestOptions.semanticScores?.core },
      contextSummary: hasValidContextSummary ? (isPhone ? conversation.contextSummary?.slice(0, 4000) : conversation.contextSummary) : undefined,
      semanticRecall: isDirector ? undefined : requestOptions.semanticRecall,
      // v510 表格记忆：长剧情开关开着才带；只进【本轮背景】。v511 群剧情每位角色都带（导演不带，客串者带但标明）；小手机不走这里（见下面请求尾巴）。
      memoryTables: !isPhone && !isDirector && memoryTablesActive(conversation) ? memoryTablesStoryBlock(normalizeMemoryTables(conversation.memoryTables), { cameo: Boolean(selfCameo) }) : undefined,
      // Phone history is already a tail slice: its indices no longer match the saved transcript.
      compressedUntil: !isPhone && hasValidContextSummary ? conversation.compressedUntil : undefined,
      // v210：长剧情（含普通群聊）走提示词缓存布局；小手机不动。
      cacheLayout: !isPhone,
      loreIndex,
      // v250：续演 / 自动活跃不是她的新一轮，不重发图片。
      noLiveImages: Boolean(requestOptions.continueWithoutUser || requestOptions.noLiveImages),
    })
    // v432 拉客串：稳定块进第一条 system（只随客串名单/她写的背景变），召回与「轮到谁」进【本轮背景】。
    const cameoRecallKeys: string[] = []
    const cameoTail: string[] = []
    if (cameoHere || groupCameoHere) {
      const parts = cameoRequestParts({ conversation, nextMessages, speaker, characters, userName: identity.name, allowSkip: Boolean(requestOptions.cameoAllowSkip), ledger: cameoRecallLedgerRef.current.get(`${conversation.id}|${speaker.id}`), sources: { conversations, memoryEntries: memoryEntries as unknown as CameoMemorySources['memoryEntries'], characters, personaState: isPersonaStoreHydrated() ? getPersonaState() : null, userName: identity.name } })
      cameoTail.push(...parts.tail)
      cameoRecallKeys.push(...parts.keys)
      if (parts.stable) {
        const firstTurn = promptMessages.findIndex((message) => message.role !== 'system')
        promptMessages.splice(firstTurn < 0 ? promptMessages.length : firstTurn, 0, { role: 'system', content: parts.stable })
      }
    }
    // v371 定时唤醒：长剧情单聊记下第一条 system（缓存布局下是稳定前缀），聊完同步给 role-wake。
    if (!isPhone && !isGroup && !isDirector && !selfCameo && promptMessages[0]?.role === 'system' && typeof promptMessages[0].content === 'string') setStoryWakeSnapshot(conversation.id, promptMessages[0].content)
    const storedRelationshipStage: RelationshipStage | 0 = capturedCharacter.name === '顾霆深' && !isPhone
      ? Math.max(conversation.relationshipStages?.[capturedCharacter.id] || 0, highestRelationshipStage(nextMessages, capturedCharacter.id) || 0) as RelationshipStage
      : 0
    if (cameoTail.length) promptMessages.push({ role: 'system', content: cameoTail.join('\n\n') })
    // v441：客串者也带自己的小手机戏外日常和这本戏里他自己的幕后手记（她要求「一样的群聊记忆和幕后手记」）。
    if (!isPhone && !isDirector) {
      // 长剧情里的他私底下知道小手机上的戏外日常，但戏里不提。
      const backstage = buildBackstageNote(conversations, speaker.id, speaker.name, identity.name, (id) => characters.find((item) => item.id === id)?.name || '角色', conversation.backstageGroupIds)
      if (backstage) promptMessages.push({ role: 'system', content: backstage })
      // v429：手记里写清谁演谁（群里其他成员是独立卡，自己演，不是她演的）
      const cast = backstageCastFor(conversation, speaker.id)
      const notebookPrompt = buildBackstagePrompt({ notebook: conversation.backstageNotebook, speakerId: speaker.id, speakerName: speaker.name, userName: phoneIdentity.name, heroineName: identity.name !== phoneIdentity.name ? identity.name : '', statusTag: requiresCharacterStatus ? statusTag : '', ...cast })
      // v201：她在手记里的回复由他在手记里当场回，主线不再附图、不再要求正文末尾回她。
      if (notebookPrompt) promptMessages.push({ role: 'system', content: notebookPrompt })
    }
    // v186 一起听歌：只在有歌正在放时注入，导演不注入
    if (!isDirector) { const musicNote = currentMusicNote(buildMusicNote); if (musicNote) promptMessages.push({ role: 'system', content: musicNote }) }
    // v447 表情回应（小手机的说明在 funNote 旁边）。
    if (!isPhone && !isDirector) promptMessages.push({ role: 'system', content: reactionModelNote(identity.name) })
    // v472 戏里也记得戏外（默认开）：独立窗口 + 小手机里属于他的记忆，当作情感底色，不当剧情事实。
    if (!isPhone && !isDirector && conversation.offstageMemory !== false && isPersonaStoreHydrated()) {
      const offstage = buildOffstageStoryNote({
        charName: speaker.name,
        userName: phoneIdentity.name,
        heroineName: identity.name !== phoneIdentity.name ? identity.name : '',
        window: personaWindowForBackstage(getPersonaState(), [speaker.id, ...characterAliasIds(speaker, characters).filter((id) => id !== speaker.id)], phoneIdentity.name, 6),
        digest: channelDigestFor(speaker.id, ['backstage', 'persona-window']),
      })
      if (offstage) promptMessages.push({ role: 'system', content: offstage })
    }
    if (storedRelationshipStage) promptMessages.push({ role: 'system', content: relationshipStageLockInstruction(storedRelationshipStage) })
    if (isPhone) {
      // v511 表格记忆（小手机）：请求尾巴单独一条 system（和 phoneNudge / 表情说明同一区），≤480 字；第一条 system 不动。
      if (memoryTablesActive(conversation)) promptMessages = withTailSystem(promptMessages, memoryTablesPhoneBlock(normalizeMemoryTables(conversation.memoryTables), { altNames: conversation.phone?.dm ? [] : phoneAltNamesOf(conversationsRef.current.find((item) => item.id === conversation.id)?.phone ?? conversation.phone), userName: identity.name }))
      // v413 表情：怎么发、能发哪些（她起过名字的表情 + 内置会动的）。
      promptMessages.push({ role: 'system', content: phoneStickerNote(phoneStickerLoad.current.list) })
      const castNow = conversation.phone?.dm ? null : liveTheater(conversation.id)   // v453 演员这次换成小剧场的最后检查（允许动作 + 对白）
      promptMessages.push({ role: 'system', content: castNow?.castIds.includes(speaker.id) ? phoneTheaterFinalGuard(speaker.name, identity.name, castNow) : phoneFinalGuard(speaker.name, identity.name) })
      // v408：最后一轮超过 2 小时且她在聊别的，游戏视为已结束，不再注入。
      if (!conversation.phone?.dm && conversation.phone?.game && isPhoneGameLive(conversation.phone.game, nextMessages)) promptMessages.push({ role: 'system', content: buildPhoneGameNote(conversation.phone.game, speaker.id, identity.name) })
      // v468 锄大地：只给公开信息（每家剩几张、桌上最后一手、谁不要）；上桌的人多知道自己手牌。打完 10 分钟后不再提。
      const bigTwoNow = conversation.phone?.dm ? undefined : readBigTwo(conversationsRef.current.find((item) => item.id === conversation.id)?.phone?.bigTwo ?? conversation.phone?.bigTwo)
      if (bigTwoNow && bigTwoNoteLive(bigTwoNow)) promptMessages.push({ role: 'system', content: buildBigTwoNote(bigTwoNow, speaker.id, identity.name, bigTwoMomentRef.current?.conversationId === conversation.id ? bigTwoMomentRef.current.moment : null) })
      // v473 谁是卧底：只给说话的人——上桌的只知道自己的词，围观的一个词都不知道；打完公布后才写双方的词。
      const undercoverNow = conversation.phone?.dm ? undefined : readUndercover(conversationsRef.current.find((item) => item.id === conversation.id)?.phone?.undercover ?? conversation.phone?.undercover)
      if (undercoverNow && undercoverNoteLive(undercoverNow)) promptMessages.push({ role: 'system', content: buildUndercoverNote(undercoverNow, speaker.id, identity.name, undercoverMomentRef.current?.conversationId === conversation.id ? undercoverMomentRef.current.moment : null) })
    }
    else if (isDirector) promptMessages.push({ role: 'system', content: `${DIRECTOR_OUTPUT_GUARD}\n\n${directorRuntimeBoundary(groupNames.filter((name) => name !== speaker.name))}` })
    else if (requiresCharacterStatus) {
      const fieldGuard = statusProtocol.fields.length
        ? `状态栏必须按卡片顺序逐项保留字段：${statusProtocol.fields.join('、')}。每一项都写本轮结束时的具体事实；没有变化就沿用上一轮的具体值，不能写“本轮未更新”“以正文为准”“延续当前剧情”等占位话，也不能删除字段。`
        : '状态栏字段不能省略；每项都写具体事实，没有变化则沿用上一轮的具体值，禁止使用空泛占位话。'
      promptMessages.push({ role: 'system', content: `【最终输出结构校验】完成正文后必须检查：回复末尾有且只有一个闭合的 <${statusTag}>...</${statusTag}>。${fieldGuard}不得省略状态栏，不得把状态栏规则写进正文。` })
    }
    if (requestOptions.continueWithoutUser) {
      // This instruction exists only for the outbound request. It is never
      // saved as a user bubble, so one-tap continuation cannot pollute the
      // visible transcript, long-term memory or later user-authored turns.
      promptMessages.push({
        role: 'user',
        content: isPhone ? phoneDeliveryInstruction(speaker.name, identity.name, Boolean(conversation.phone?.dm), true, requestOptions.phoneNudge) : `请让${speaker.name}从上一条回复的结束处自然续演并推进当前剧情。不要复述已经写过的内容，不要替用户新增台词、动作、心理或关键选择，不要提及本条续演指令。`,
      })
    }
    if (isPhone && !requestOptions.continueWithoutUser && (conversation.phone?.dm || requestOptions.phoneNudge)) promptMessages.push({ role: 'system', content: phoneDeliveryInstruction(speaker.name, identity.name, Boolean(conversation.phone?.dm), false, requestOptions.phoneNudge) })
    // v198 剧情美化卡：只给单人剧情和普通群聊（不含小手机群/私聊、不含导演）。
    // v210：完整规则（含歌单）进开头稳定的 system，尾巴里只留一句提醒，免得每轮重发、也不打断缓存。
    if (filmCardEnabled && !isPhone && !isDirector) {
      const firstTurn = promptMessages.findIndex((message) => message.role !== 'system')
      promptMessages.splice(firstTurn < 0 ? promptMessages.length : firstTurn, 0, { role: 'system', content: filmCardInstruction(speaker.name, identity.name, requiresCharacterStatus, useMusicStore.getState().tracks.map((track) => track.name)) })
      promptMessages.push({ role: 'system', content: FILM_CARD_REMINDER })
    }
    const variablesPrompt = buildStoryVariablesPrompt(requestOptions.contextOverride ? requestOptions.contextOverride.storyVariables : conversation.storyVariables, speaker.id)
    if (variablesPrompt) promptMessages.push({ role: 'system', content: variablesPrompt })
    // This must be the final outbound instruction.  In particular, director
    // and status-format guards must not push a one-shot user direction into a
    // weaker, earlier context position where some models silently ignore it.
    promptMessages = withFinalTemporaryPlotInstruction(
      promptMessages,
      capturedTemporaryPlot?.text,
      speaker.name,
      identity.name,
      capturedTemporaryPlot?.mode,
      isDirector,
      capturedTemporaryPlot?.images,
    )
    return { promptMessages, promptStats, capturedCharacter, capturedMemoryConfig, capturedMemories, isGroup, isDirector, statusTag, requiresCharacterStatus, groupNames, storedRelationshipStage, capturedTemporaryPlot, cameoRecallKeys, selfCameo: Boolean(selfCameo) }
  }

  const previewFor = (conversation: Conversation, nextMessages: Message[], speaker: Character, requestOptions: AssistantRequestOptions = {}): RequestPreview => {
    const prepared = prepareAssistantRequest(conversation, nextMessages, speaker, requestOptions)
    return { speaker: speaker.name, model: conversationApiFor(conversation, speaker.id, api).modelName, messages: conversation.phone ? prepared.promptMessages : foldPromptForRelay(prepared.promptMessages), ...prepared.promptStats, hasTemporaryPlot: Boolean(prepared.capturedTemporaryPlot) }
  }

  const openRequestPreview = () => {
    if (!activeConversation) return
    const conversation = activeConversation
    const members = conversationMemberIds().map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))
    const mentionedIds = findMentionedParticipantIds(draft, members)
    const text = conversation.kind === 'group' ? stripParticipantMentions(draft, members) : draft.trim()
    const nextMessages: Message[] = text ? [...messages, { id: nextMessageId(messages), role: 'user', text }] : messages
    // v432：有客串者时，预览这一轮会开口的每个人（主角 + 被点到的客串者）。
    const cameoList = conversation.kind !== 'group' ? presentCameos(conversation, characters) : []
    const cameoPlan = cameoList.length && text ? planCameoTurn({ text, main: { id: activeCharacter.id, name: activeCharacter.name }, cameos: cameoList, mode: conversation.cameoReplyMode }) : null
    const speakers = conversation.kind === 'group' ? mentionedIds.map((id) => members.find((item) => item.id === id)).filter((item): item is Character => Boolean(item)) : cameoPlan ? cameoPlan.map((step) => step.main ? activeCharacter : cameoList.find((item) => item.characterId === step.id)?.character).filter((item): item is Character => Boolean(item)) : [activeCharacter]
    setRequestPreviews(speakers.map((speaker) => previewFor(conversation, nextMessages, speaker, { explicitlyMentioned: mentionedIds.includes(speaker.id) || speaker.id !== activeCharacter.id, continueWithoutUser: conversation.kind !== 'group' && !text })))
    // v487：小手机里看完「模型发送内容」返回直接回聊天，不再把设置抽屉又弹出来。
    navigate('request-preview', conversation.phone ? undefined : 'right')
  }

  const updateBookmark = (messageId: number, note: string | null) => {
    if (!activeConversation) return
    setConversations((current) => current.map((item) => {
      if (item.id !== activeConversation.id || !item.messages.some((message) => message.id === messageId)) return item
      const bookmarks = { ...item.bookmarks }
      if (note === null) delete bookmarks[String(messageId)]
      else bookmarks[String(messageId)] = { note, createdAt: bookmarks[String(messageId)]?.createdAt || Date.now() }
      return { ...item, bookmarks }
    }))
  }

  /** v447 表情回应：她点一个贴上，同一个再点取消，点别的替换。不触发回复。 */
  const reactToMessage = (messageId: number, emoji: string) => {
    if (!activeConversation) return
    const conversationId = activeConversation.id
    const name = identityFor(activeConversation).name
    setConversations((current) => current.map((item) => item.id !== conversationId || !item.messages.some((message) => message.id === messageId) ? item : {
      ...item,
      messages: item.messages.map((message) => {
        if (message.id !== messageId) return message
        const reactions = toggleReaction(message.reactions, 'user', name, emoji)
        if (reactions) return { ...message, reactions }
        const { reactions: _old, ...rest } = message
        void _old
        return rest
      }),
    }))
  }

  const startQuoteReply = (message: Message) => {
    if (!activeConversation?.phone) return
    const author = message.role === 'user' ? phoneAuthorName(message, identityFor(activeConversation).name, activeConversation.phone) : messageCharacterName(message)
    const cleaned = message.role === 'assistant' ? cleanPhoneOutput(message.text) : message.text
    const raw = cleaned || (message.role === 'assistant' && containsPhoneReasoning(message.text) ? '（内部分析已拦截）' : message.text)
    setQuoteDraft({ ...buildMessageQuote({ ...message, text: raw }, author), conversationId: activeConversation.id })
    setMessageMenuId(null)
    window.requestAnimationFrame(() => composerRef.current?.focus())
  }

  const jumpToQuoted = (messageId: string) => {
    if (!activeConversation) return
    const index = activeConversation.messages.findIndex((message) => String(message.id) === messageId)
    if (index < 0) return
    const targetId = activeConversation.messages[index].id
    if (index < chatWindowStart) {
      const anchor = chatWindowAnchorIncluding(activeConversation.messages, chatWindowStart, index)
      if (pendingChatLatestScrollRef.current === chatScrollKey) pendingChatLatestScrollRef.current = null
      keyboardScrollPin.release()
      setChatWindowAnchors((current) => ({ ...current, [chatScrollKey]: anchor }))
    }
    window.setTimeout(() => {
      const element = messageListRef.current?.querySelector(`[data-message-id="${targetId}"]`)
      if (!element) return
      element.scrollIntoView({ block: 'center', behavior: 'smooth' })
      element.classList.add('story-message-highlight')
      window.setTimeout(() => element.classList.remove('story-message-highlight'), 1800)
    }, index < chatWindowStart ? 120 : 0)
  }

  const jumpToMessage = (messageId: number) => {
    if (!activeConversation) return
    const index = activeConversation.messages.findIndex((message) => message.id === messageId)
    if (index >= 0 && index < chatWindowStart) {
      const anchor = chatWindowAnchorIncluding(activeConversation.messages, chatWindowStart, index)
      setChatWindowAnchors((current) => ({ ...current, [activeConversation.id]: anchor }))
    }
    pendingMessageJumpRef.current = { conversationId: activeConversation.id, messageId }
    setDrawer(null)
    replacePage('chat')
  }

  /**
   * v432：客串者在本剧里新经历的事记到他自己名下（conversation.characterMemories[他的 id]）。
   * 以后他的前世记忆（独立窗口、他自己的长剧情召回）读〔长剧情·客串〕那段时就有这些。
   */
  const extractCameoMemory = async (conversationId: string, characterId: string, source?: Message[]) => {
    const key = `${conversationId}|${characterId}`
    if (cameoMemoryRunsRef.current.has(key)) return 0
    const conversation = conversationsRef.current.find((item) => item.id === conversationId)
    if (!conversation) return 0
    const working = source ? { ...conversation, messages: source } : conversation
    const pending = pendingCameoMessages(working, characterId)
    const cameoCharacter = characters.find((item) => item.id === characterId)
    // v433：群剧情里「主角」= 群里的原成员（第一位的卡，名字写全体原成员）。
    const groupHost = canHostGroupCameos(conversation) ? groupCameoWorldCard(conversation, characters) : undefined
    const main = groupHost ? { ...groupHost, name: groupOriginalMemberIds(conversation).map((id) => characters.find((item) => item.id === id)?.name).filter(Boolean).join('、') || groupHost.name } : characters.find((item) => item.id === conversation.characterId)
    if (!cameoCharacter || !main || !pending.some((message) => message.role === 'assistant' && message.characterId === characterId)) return 0
    const config = memoryConfigFor(conversation.characterId)
    if (!isApiChannelComplete(config.api)) return 0
    cameoMemoryRunsRef.current.add(key)
    try {
      const identity = identityFor(conversation)
      const who = (message: Message) => message.role === 'user' ? identity.name : (characters.find((item) => item.id === cameoAuthorId(message, conversation))?.name || main.name)
      const transcript = pending.map((message) => `${who(message)}：${modelVisibleMessageText(message)}`).join('\n').slice(-16000)
      let raw = ''
      await completeChat({
        api: config.api, temperature: 0.2, topP: 1, maxTokens: 1500, streaming: false,
        signal: AbortSignal.timeout(120000),
        onDelta: (delta) => { raw += delta },
        messages: [
          { role: 'system', content: cameoMemoryExtractionPrompt(cameoCharacter.name, main.name, identity.name, anyCameoOf(conversation, characterId)?.background || '') },
          { role: 'user', content: `本次新增对话（《${conversation.title || main.name}》，${cameoCharacter.name}客串）：\n${transcript}` },
        ],
      })
      const through = pending[pending.length - 1].id
      const entries = parseCameoMemories(raw).map((item) => createCharacterMemoryEntry({ title: item.title, content: item.content, category: 'event', status: 'confirmed', sourceMemoryId: `cameo-${conversationId}-${through}`, cameo: true }))
      setConversations((current) => current.map((item) => item.id === conversationId ? updateCameo(entries.length ? mergeConversationCharacterMemories(item, [characterId], entries) : item, characterId, { memoryThrough: through }) : item))
      return entries.length
    } catch (error) {
      console.warn('[cameo] 客串记忆整理失败', error)
      return -1
    } finally {
      cameoMemoryRunsRef.current.delete(key)
    }
  }
  const maybeExtractCameoMemory = (conversationId: string, characterId: string, messages: Message[]) => {
    const conversation = conversationsRef.current.find((item) => item.id === conversationId)
    if (!conversation) return
    if (pendingCameoMessages({ ...conversation, messages }, characterId).length >= STORY_CAMEO_MEMORY_EVERY) void extractCameoMemory(conversationId, characterId, messages)
  }

  const generateAssistant = async (
    conversation: Conversation,
    nextMessages: Message[],
    speaker = activeCharacter,
    speakerApi = api,
    requestOptions: AssistantRequestOptions = {},
  ): Promise<Message[]> => {
    const identity = identityFor(conversation)
    // v474 这一轮提示词里带了「外卖送到了」私下说明的那几单：回复成功后记为他已反应。
    const takeoutDelivered = conversation.phone ? pendingDeliveredToMe(nextMessages, speaker.id, Date.now()) : []
    const resolvedSpeakerApi = conversationApiFor(conversation, speaker.id, speakerApi)
    if (scheduleEnabled && conversation.phone) {
      const recent = nextMessages.filter((message) => !message.phoneNotice).slice(-10).map((message) => `${message.role === 'user' ? identity.name : speaker.name}：${message.text}`).join('\n')
      const schedulePromise = getOrCreateSchedule(speaker, resolvedSpeakerApi, recent).catch(() => fallbackSchedule(beijingDate(), speaker.id))
      await Promise.race([schedulePromise, new Promise<void>((resolve) => window.setTimeout(resolve, 4000))])
      if (!findSchedule(speaker.id, beijingDate())) {
        const fallback = fallbackSchedule(beijingDate(), speaker.id)
        writeSchedules([...readSchedules().filter((item) => !(item.charId === speaker.id && item.date === fallback.date)), fallback])
      }
    }
    if (!isApiChannelComplete(resolvedSpeakerApi)) {
      setChatError(`请先为 ${speaker.name} 配置完整的 API 渠道。`)
      if (conversation.phone) phoneFailRef.current = { conversationId: conversation.id, speakerId: speaker.id, reason: '渠道没配好' }
      return nextMessages
    }
    // v491 看头像（v482）不再跟这条回复同时打到同一个渠道：等这条回复结束（成功或失败）再在后台看，免得限并发的中转站把正经回复挤掉。
    const avatarPhoneDm = Boolean(conversation.phone?.dm)
    const refreshAvatarsAfterReply = conversation.phone ? () => { void refreshAvatarLooks([...(avatarPhoneDm ? [speaker] : (conversation.participantIds || []).map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]).map((member) => ({ id: member.id, name: member.name, avatar: member.avatar })), { id: 'user', name: phoneIdentity.name, avatar: phoneIdentity.avatar }], resolvedSpeakerApi, async (avatar) => needsAvatarThumbnail(avatar) ? loadAvatarThumbnail(avatar, 256).catch(() => avatar) : avatar) } : null
    const conversationId = conversation.id
    if (generationControllers.current.has(conversationId)) {
      if (conversation.phone) phoneFailRef.current = { conversationId, speakerId: speaker.id, reason: '上一条还没收完' }
      return nextMessages
    }
    // v452 这一轮里她刚撤回的那条：请求和写回都用已撤回的版本。
    if (conversation.phone) nextMessages = carryPhoneRecalls(nextMessages, conversationsRef.current.find((item) => item.id === conversationId)?.messages)
    requestChatLatestScroll(conversationId)

    const speakingCameo = Boolean(anyCameoOf(conversation, speaker.id))
    const capturedTemporaryPlot = speakingCameo ? undefined : captureTemporaryPlot(conversation, Boolean(requestOptions.explicitlyMentioned), speaker.id)
    const snapshot = requestOptions.contextOverride || currentConversationContext(conversation)
    const capturedContext = storeContextSnapshot(conversation, snapshot, crypto.randomUUID())
    const assistantMessage: Message = { id: requestOptions.replacement?.id ?? nextMessageId(nextMessages), role: 'assistant', characterId: speaker.id, text: '正在回应…', contextSnapshotId: capturedContext.snapshotId }
    nextMessages = nextMessages.map((message, index) => index === nextMessages.length - 1 && message.role === 'user' && !message.contextSnapshotId ? { ...message, contextSnapshotId: capturedContext.snapshotId } : message)
    const pendingMessages = [...nextMessages, assistantMessage]
    setConversations((current) => {
      const exists = current.some((item) => item.id === conversationId)
      if (!exists) return [...current, { ...capturedContext.conversation, messages: pendingMessages, updatedAt: Date.now() }]
      return current.map((item) => item.id === conversationId ? { ...item, contextSnapshots: { ...item.contextSnapshots, ...capturedContext.conversation.contextSnapshots }, messages: carryPhoneRecalls(carryReactions(pendingMessages, item.messages), item.messages), updatedAt: Date.now() } : item)
    })
    setChatError('')

    const controller = new AbortController()
    generationControllers.current.set(conversationId, controller)
    generationSpeakerRef.current.set(conversationId, speaker.id)
    // v418 她在他回的时候把他禁言了：这条不留（不进记录、不算这轮说过话）。
    const mutedAway = () => {
      if (!conversation.phone || conversation.phone.dm || requestOptions.replacement) return false
      const key = `${conversationId}:${speaker.id}`
      const liveMutes = conversationsRef.current.find((item) => item.id === conversationId)?.phone?.mutes
      const liveHeld = isPhoneHeld(conversationsRef.current.find((item) => item.id === conversationId)?.phone?.holding, speaker.id)   // v419 回到一半被移出群聊
      if (!phoneMuteDropRef.current.has(key) && !isPhoneMuted(liveMutes, speaker.id) && !liveHeld) return false
      phoneMuteDropRef.current.delete(key)
      phoneMuteDroppedRef.current = conversationId
      setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, messages: item.messages.filter((message) => message.id !== assistantMessage.id) } : item))
      return true
    }
    if (requestOptions.rollbackConversation) generationRollbacks.current.set(conversationId, { controller, conversation: requestOptions.rollbackConversation })
    setGeneratingIds((current) => [...current.filter((id) => id !== conversationId), conversationId])
    let output = ''
    let stagedVisibleOutput = ''
    let streamRenderTimer: number | null = null
    let thinkingIndicatorShown = false
    // Hidden steps (a finite 幕后安排 writes and checks before showing anything) get a
    // live label with the seconds waited, so a slow model never looks frozen.
    let phaseTimer: number | null = null
    const generationStartedAt = Date.now()
    // The seconds tick inside <PhaseElapsed> only. Writing them into conversations
    // every second re-rendered the whole app, re-serialized every chat (and the
    // wallpapers) and froze scrolling on iOS for the entire hidden phase.
    const phaseKey = `${conversationId}|${assistantMessage.id}`
    const stopPhase = () => {
      phaseTimer = null
      phaseStartedAtRef.current.delete(phaseKey)
    }
    const showPhase = (label: string) => {
      phaseTimer = 1
      phaseStartedAtRef.current.set(phaseKey, generationStartedAt)
      setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, messages: item.messages.map((message) => message.id === assistantMessage.id ? { ...message, text: label } : message) } : item))
    }
    const commitStreamOutput = () => {
      streamRenderTimer = null
      stopPhase()
      const text = stagedVisibleOutput || '正在整理回复…'
      setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, messages: item.messages.map((message) => message.id === assistantMessage.id ? { ...message, text } : message) } : item))
    }
    const cancelQueuedStreamRender = () => {
      if (streamRenderTimer !== null) window.clearTimeout(streamRenderTimer)
      streamRenderTimer = null
    }

    const busyKey = peekChannelKey(resolvedSpeakerApi)   // v493 这条渠道正在回复
    busyChannelsRef.current.set(busyKey, (busyChannelsRef.current.get(busyKey) || 0) + 1)
    try {
      // 语义召回：只在本对话里找意思相近的旧原话；关着时立刻得到 ''，失败/4 秒超时也得到 ''，不挡发送。
      const isDirectorSpeaker = Boolean(conversation.directorCharacterId && speaker.id === conversation.directorCharacterId)
      // v252：一轮只嵌她最新一句；滑出窗口那段（最多 300 条）交给混合召回（用这里的原始分），
      // 旧原文块只补更深处的，不和滑出窗口的召回重复；核心记忆较早条目的小段也一起打分（向量算一次就存库）。
      const recallWindowStart = storyHistoryWindow(nextMessages, { compressedUntil: conversation.compressedUntil, hasSummary: Boolean(conversation.contextSummary && (conversation.contextSummaryRevision || 0) === (conversation.historyRevision || 0)), memoryLength, tokenBudget: historyTokenBudget }).start
      const forumRecallOn = Boolean(conversation.phone && !conversation.phone.forumSyncOff)
      const tableRecallTables = memoryTablesActive(conversation) && !isDirectorSpeaker && conversation.memoryTables?.archive?.length ? normalizeMemoryTables(conversation.memoryTables) : undefined
      const tableRecallOn = Boolean(tableRecallTables?.archive.length)
      const forumNameOf = (id: string) => id === FORUM_USER ? identity.name : characters.find((item) => item.id === id)?.name || '已离开的角色'
      const semanticRaw = isDirectorSpeaker ? null : await semanticRecallForConversation({
        conversation: { id: conversationId, messages: nextMessages },
        inContextIds: new Set(nextMessages.slice(Math.max(0, recallWindowStart - EVICTED_POOL_MAX)).map((message) => message.id)),
        speakerName: (message) => message.role === 'user' ? identity.name : messageCharacterName(message as Message, conversation),
        // v497：超过 24 小时的论坛旧帖 / 评论也交给语义召回（只在小手机群聊 / 私聊，同一次查询、同一个超时）。
        ...(forumRecallOn || tableRecallOn ? { extraChunks: [
          ...(forumRecallOn ? [{ namespace: FORUM_MEMORY_NAMESPACE, items: forumMemoryChunks(forumThreadsRef.current, forumNameOf) }] : []),
          // v510：表格里删掉 / 完成的约定、变更前的关系（带日期）也进语义召回（同一次查询；key 稳定，只补嵌新条目）。
          ...(tableRecallOn ? [{ namespace: memoryTablesNamespace(conversationId), items: memoryTableArchiveChunks(tableRecallTables) }] : []),
        ] } : {}),
        chunks: { namespace: `core:${conversationId}:${speaker.id}`, items: [...coreMemoryChunks({ ...speaker, characterMemory: memoriesForConversationCharacter(conversation, speaker) }, conversation.contextSummary && (conversation.contextSummaryRevision || 0) === (conversation.historyRevision || 0) ? stripUiOnlyStatusBlocks(conversation.contextSummary) || undefined : undefined), ...(loreIndex ? storyLoreChunks(speaker.characterBook, speaker.name) : [])] },
      })
      const forumRecall = forumRecallOn && semanticRaw ? renderForumRecall(forumThreadsRef.current, semanticRaw.chunkScores, { speakerId: speaker.id, nameOf: forumNameOf }) : ''
      const tableRecall = tableRecallOn && semanticRaw ? renderMemoryTableRecall(tableRecallTables, semanticRaw.chunkScores) : ''
      const semantic = semanticRaw && (forumRecall || tableRecall) ? { ...semanticRaw, text: [semanticRaw.text, forumRecall, tableRecall].filter(Boolean).join('\n\n') } : semanticRaw
      const semanticOptions = semantic && (semantic.text || semantic.messageScores.size || semantic.chunkScores.size) ? { ...requestOptions, ...(semantic.text ? { semanticRecall: semantic.text } : {}), semanticScores: { messages: semantic.messageScores, core: semantic.chunkScores } } : requestOptions
      const prepared = prepareAssistantRequest(conversation, nextMessages, speaker, semanticOptions)
      const { promptStats, capturedCharacter, capturedMemoryConfig, isGroup, isDirector, statusTag, requiresCharacterStatus, groupNames, storedRelationshipStage } = prepared
      // v432：客串记忆召回真的发出去了才记冷却（预览不记）。
      if (prepared.cameoRecallKeys.length) {
        const ledgerKey = `${conversationId}|${speaker.id}`
        const ledger = { ...cameoRecallLedgerRef.current.get(ledgerKey) }
        const turn = nextMessages.filter((message) => message.role === 'user').length
        prepared.cameoRecallKeys.forEach((key) => { ledger[key] = turn })
        cameoRecallLedgerRef.current.set(ledgerKey, Object.fromEntries(Object.entries(ledger).sort((a, b) => b[1] - a[1]).slice(0, 120)))
      }
      // v251：这轮真的发出去了才记冷却（预览不记）。
      if (promptStats.evictedKeys?.length) {
        const ledger = { ...evictedRecallLedgerRef.current.get(conversationId) }
        const turn = nextMessages.filter((message) => message.role === 'user').length
        promptStats.evictedKeys.forEach((key) => { ledger[key] = turn })
        evictedRecallLedgerRef.current.set(conversationId, Object.fromEntries(Object.entries(ledger).sort((a, b) => b[1] - a[1]).slice(0, 120)))
      }
      let promptMessages = prepared.promptMessages
      if (requestOptions.sensorPrompt) promptMessages = [...promptMessages, { role: 'user' as const, content: requestOptions.sensorPrompt }]
      let discoveredTools: Awaited<ReturnType<typeof fetchToolDefinitions>> = []
      const latestUserText = requestOptions.sensorPrompt ? '' : [...nextMessages].reverse().find((message) => message.role === 'user')?.text
      if (toolService.key.trim() && toolService.url.trim() && resolvedSpeakerApi.protocol !== 'anthropic' && wantsRoleTools(latestUserText)) {
        try { discoveredTools = await fetchToolDefinitions(toolService, controller.signal) }
        catch (error) { console.warn('[tools] discovery skipped', error) }
      }
      const runCompletion = async () => {
        const requests = lastRequestsRef.current.get(conversationId) || new Map<string, RequestPreview>()
        // v210：长剧情发出前折叠——一条稳定的开头 system，每轮会变的并进最新用户消息末尾（只在请求里）；Claude 加 cache_control。
        const wireMessages = conversation.phone ? promptMessages : foldPromptForRelay(promptMessages)
        requests.set(speaker.id, { speaker: speaker.name, model: resolvedSpeakerApi.modelName, sentAt: Date.now(), ...promptStats, hasTemporaryPlot: Boolean(capturedTemporaryPlot), messages: wireMessages.map((message) => ({ ...message })) })
        lastRequestsRef.current.set(conversationId, requests)
        const completionOptions = {
        api: resolvedSpeakerApi,
        messages: conversation.phone ? wireMessages : withPromptCache(wireMessages, resolvedSpeakerApi),
        onUsage: conversation.phone ? undefined : (usage: Parameters<NonNullable<CompletionOptions["onUsage"]>>[0]) => recordPromptUsage('main', usage),
        temperature,
        topP,
        maxTokens,
        streaming: discoveredTools.length ? false : conversation.phone ? true : streaming,
        timeoutMs: conversation.phone ? Math.max(1, PHONE_COMPLETION_TIMEOUT_MS - (Date.now() - generationStartedAt)) : undefined,
        signal: controller.signal,
        onActivity: (activity: CompletionActivity) => {
          if (conversation.phone && !stagedVisibleOutput && !finitePlot) {
            if (activity === 'retrying') showPhase('渠道暂未返回，正在重连…')
            else if (activity === 'connecting') showPhase('正在连接模型…')
            else if (activity === 'thinking' && !thinkingIndicatorShown) { thinkingIndicatorShown = true; showPhase('模型正在思考…') }
            else if (activity === 'content' && !output) showPhase('已收到数据，正在生成消息…')
            return
          }
          if (activity !== 'thinking' || output || thinkingIndicatorShown || phaseTimer !== null) return
          thinkingIndicatorShown = true
          setConversations((current) => current.map((item) => item.id === conversationId ? {
            ...item,
            messages: item.messages.map((message) => message.id === assistantMessage.id ? { ...message, text: '正在思考…' } : message),
          } : item))
        },
          onDelta: (delta: string) => {
          output += delta
          // v280：幕后安排的第一稿也边写边显示，不再藏起来等检查（之前要等 2–3 分钟）。
          const staged = sanitizeAssistantOutput(output, { director: isDirector })
          // Keep partial analysis headings private, but show completed chat sentences
          // while the model is still generating the rest of its reply.
          const preview = conversation.phone ? phoneStreamPreview(staged) : stripReactionForStreaming(stripStatusBlocksForStreaming(stripBackstageForStreaming(staged)))
          if (conversation.phone && (!preview || preview === stagedVisibleOutput)) return
          stagedVisibleOutput = preview
          // About 20 visual updates per second still looks fluid, while avoiding a full
          // React + regex + HTML sanitization pass for every tiny network chunk.
          if (streamRenderTimer === null) streamRenderTimer = window.setTimeout(commitStreamOutput, 48)
          },
        }
        const relayEligible = relay.enabled && Boolean(relay.url && relay.key) && !conversation.phone && conversation.kind !== 'group' && !isDirector && !speakingCameo
        if (relayEligible) {
          try {
            return await startRelay({
              id: crypto.randomUUID(), conversationId, assistantId: assistantMessage.id, api: resolvedSpeakerApi,
              messages: wireMessages, temperature, topP, maxTokens, tools: discoveredTools.length ? discoveredTools : undefined,
              signal: controller.signal, onDelta: (delta) => completionOptions.onDelta(delta),
            })
          } catch (error) {
            if (controller.signal.aborted) throw error
            // A normal HTTP/configuration failure is a direct-API fallback, not
            // an interrupted background job. Do not resurrect it on next launch.
            // The relay itself keeps pending only for an actual interrupted fetch.
            console.warn('[relay] failed; falling back to direct API', error)
            // v325：中继半路卡住时把显示了一半的字清掉，直连从头写，避免重复。
            output = ''
            stagedVisibleOutput = ''
          }
        }
        if (discoveredTools.length) {
          try {
            return await completeChatWithTools({ ...completionOptions, tools: discoveredTools, executeTool: (call) => callTool(toolService, call, controller.signal), onToolActivity: (active) => { if (active) showPhase('正在查资料…') } })
          } catch (error) {
            console.warn('[tools] execution skipped; falling back to ordinary chat', error)
            output = ''
            return completeChat(completionOptions)
          }
        }
        return completeChat(completionOptions)
      }
      const finitePlot = Boolean(capturedTemporaryPlot && capturedTemporaryPlot.mode !== 'persistent')
      if (conversation.phone) showPhase('正在等待模型回复…')
      let completion = await runCompletion()
      cancelQueuedStreamRender()
      if (!output.trim()) throw new Error('模型没有返回内容')
      // v416：被 @ / 被引用 / 被群友叫到的人不许 [不接话]——再请一次；还是不说就报错（不当成「这轮不出声」悄悄跳过）。
      const phoneGroupSkipped = () => Boolean(conversation.phone && !conversation.phone.dm && !isDirector && isPhoneGroupSkip(output.replace(/<think>[\s\S]*?<\/think>/g, '')))
      if ((requestOptions.explicitlyMentioned || requestOptions.mustReply) && phoneGroupSkipped()) {
        output = ''
        stagedVisibleOutput = ''
        thinkingIndicatorShown = false
        showPhase('正在重新生成消息…')
        promptMessages = withAssistantRetryInstruction(promptMessages, (requestOptions.explicitlyMentioned ? phoneMentionRetryNudge : phoneMustReplyNudge)(conversation.phone && !conversation.phone.dm ? lastUserAuthor(nextMessages.slice(-12), identity.name, conversation.phone) : identity.name), Boolean(capturedTemporaryPlot))
        completion = await runCompletion()
        cancelQueuedStreamRender()
        if (!output.trim() || phoneGroupSkipped()) throw new Error(requestOptions.explicitlyMentioned ? `${speaker.name}这次没回出来，可以再 @ 一次或换个模型。` : '只回了 [不接话] / 空内容')
      }
      // v414 群里这轮不想说（[不接话]）：不留气泡、不重试，后面的人照常。
      if (phoneGroupSkipped()) {
        phoneSkipRef.current = conversationId
        setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, messages: item.messages.filter((message) => message.id !== assistantMessage.id) } : item))
        return nextMessages
      }
      if (mutedAway()) return nextMessages
      // v432 客串者自然接话时这轮不想说（[不接话]）：不留气泡、不重试。
      if (speakingCameo && requestOptions.cameoAllowSkip && isGroupSkip(sanitizeAssistantOutput(output, { director: false }) || output.replace(/<think>[\s\S]*?<\/think>/g, ''))) {
        setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, messages: item.messages.filter((message) => message.id !== assistantMessage.id) } : item))
        return nextMessages
      }
      let cleanOutput = stripScheduleTags(sanitizeAssistantOutput(output, { director: isDirector }))
      const identityLeak = isGroup && !isDirector && hasGroupIdentityLeak(cleanOutput || output, speaker.name, groupNames)
      const phoneReasoningLeak = Boolean(conversation.phone && containsPhoneReasoning(cleanOutput || output) && !cleanPhoneOutput(cleanOutput || output))
      if (!hasCompleteRoleplayBody(cleanOutput || output, isDirector) || identityLeak || phoneReasoningLeak) {
        output = ''
        stagedVisibleOutput = ''
        thinkingIndicatorShown = false
        if (finitePlot) showPhase('第一稿不完整，正在补全正文')
        else if (conversation.phone) showPhase(phoneReasoningLeak ? '已拦截内部分析，正在重新生成消息…' : '正在重新生成消息…')
        else setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, messages: item.messages.map((message) => message.id === assistantMessage.id ? { ...message, text: '正在补全正文…' } : message) } : item))
        promptMessages = withAssistantRetryInstruction(promptMessages, phoneReasoningLeak
          ? `刚才输出了人设分析、反应分析或回复思路，已全部作废。不要解释你如何理解「${speaker.name}」，不要列提纲、步骤或草稿；现在直接输出「${speaker.name}」要发出的消息，一句一行。`
          : identityLeak
          ? `刚才输出发生了群聊身份串位或后台解释，已作废。你本轮唯一身份是「${speaker.name}」；不得自称、扮演、解释或代替任何其他群成员，不得代演用户，也不得提及系统、提示词、格式、暂停或角色扮演。现在只从最新场景继续输出 ${speaker.name} 的实际剧情回应。`
          : isDirector
          ? '刚才输出不完整：只写了状态栏或缺少场景正文。现在从“最新场景锚点”续写，必须输出 <scene>...</scene>、至少一段实际剧情正文，最后再输出唯一的 <director_status>...</director_status>；不得解释、分析或只输出状态栏。'
          : '刚才输出不完整：只写了状态栏，缺少实际剧情正文。现在从当前场景继续，必须先写至少一段角色正文，再在结尾输出状态栏；不得解释或只输出状态栏。', Boolean(capturedTemporaryPlot))
        completion = await runCompletion()
        cancelQueuedStreamRender()
        if (!output.trim()) throw new Error('模型补全正文失败，请重试或更换模型。')
        cleanOutput = stripScheduleTags(sanitizeAssistantOutput(output, { director: isDirector }))
        if (!hasCompleteRoleplayBody(cleanOutput || output, isDirector) || (isGroup && !isDirector && hasGroupIdentityLeak(cleanOutput || output, speaker.name, groupNames)) || (conversation.phone && containsPhoneReasoning(cleanOutput || output) && !cleanPhoneOutput(cleanOutput || output))) throw new Error(phoneReasoningLeak
          ? '模型连续两次只返回内部分析，已拦截且没有发进小手机。请重试或更换模型。'
          : identityLeak
          ? `模型连续两次发生身份串位，未写入本轮剧情。请重试；若仍出现，请改用 @${speaker.name} 点名回复或更换模型。`
          : '模型连续两次只返回状态栏或缺少剧情正文，未写入本轮剧情。请重试或更换模型。')
      }
      let plotApplied = true
      if (capturedTemporaryPlot && capturedTemporaryPlot.mode !== 'persistent') {
        // v280：正文先落地给她看，再在后台快速查一次（短输出、限时）；不再重查、不再自动重写。
        const shown = cleanOutput || output
        setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, messages: item.messages.map((message) => message.id === assistantMessage.id ? { ...message, text: shown } : message) } : item))
        const verdict = await reviewTemporaryPlotReply({
          api: resolvedSpeakerApi,
          signal: controller.signal,
          direction: capturedTemporaryPlot.text,
          reply: shown,
          speakerName: speaker.name,
          director: isDirector,
          userName: identity.name,
          independentRoleNames: groupNames.filter((name) => name !== speaker.name),
          // The checker receives visible recent history only, never another
          // member's card, project files, memories or private variables.
          recentHistory: nextMessages.slice(-4).map((message) => `${message.role}: ${modelVisibleMessageText({ ...message, text: sanitizeAssistantOutput(message.text, { director: message.characterId === conversation.directorCharacterId }) })}`).join('\n').slice(-6000),
          quick: true,
        })
        plotApplied = verdict.status === 'applied' || verdict.status === 'unknown'
        if (verdict.status === 'ignored') setChatError('这一稿好像没落实幕后安排，安排还留着：点重生成再写一稿；若其实已落实，点“已落实，结束安排”。')
        else if (!plotApplied) setChatError('检查认为幕后安排可能与当前事实或角色控制权冲突，本轮回复已保留，安排未消耗。若正文其实已落实，点“已落实，结束安排”即可清空。')
      }
      if (completion.finishReason) {
        setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, messages: item.messages.map((message) => message.id === assistantMessage.id ? { ...message, finishReason: completion.finishReason } : message) } : item))
      }

      if (!cleanOutput && containsHiddenReasoning(output, isDirector)) throw new Error('模型只返回了内部分析，惟境已拦截且没有写入剧情。请重试或换一个更遵守指令的模型。')
      const phoneLockCommand = conversation.phone ? parsePhoneLockCommand(cleanOutput || output) : null
      // v412 心声：清理正文会剥掉 [心声:…]，先取出来，最后放回存储的正文末尾（显示时藏在头像后面）。
      const phoneInnerVoice = conversation.phone && !isDirector ? extractInnerVoice(cleanOutput || output).voice : ''
      let phoneLockDenied = false
      // v447 表情回应：【表情：😂】先取出来（小手机清理会把它剥掉），最后贴到她最近一条消息上。
      const modelReaction = isDirector ? null : takeReactionTag(cleanOutput || output).emoji
      // v454 小剧场：演员写的【场景：时间｜地点】更新窗口顶上的场景栏（标签本身被 cleanPhoneOutput 剥掉）。
      // v456 也认正文剧情那种开头场景栏（时间：/地点：/环境：），存到这条消息上（stageScene），窗口里排成场景卡。
      let stageSceneForMessage: TheaterScene | null = null
      if (conversation.phone && !conversation.phone.dm && !isDirector) {
        const stage = liveTheater(conversationId)
        const scene = stage && stage.castIds.includes(speaker.id) ? parseTheaterScene(output) || parseTheaterScene(cleanOutput || output) : null
        stageSceneForMessage = scene
        // v455 演员这次还是没写（或只写了一项）：缺的按番外背景猜（瑞士雪山 → 雪山、周末 → 周末），标「猜的」，下次照样逼他写。
        if (stage && stage.castIds.includes(speaker.id)) patchPhoneConversation(conversationId, (item) => {
          const now = readPhoneTheater(item.phone?.theater)
          if (!now || now.id !== stage.id) return item
          const next = fillTheaterSceneGuess(applyTheaterScene(now, scene))
          return next === now ? item : { ...item, phone: { ...item.phone!, theater: next } }
        })
      }
      // v448 AI 管理员：【踢出：名字】/【禁言：名字 10分钟】先取出来（小手机清理会剥掉）；只有管理员的才执行，等这条发出去以后再动手。
      // v453 小剧场在演：管理员的【踢出】【禁言】【记下】一律不执行（标签照样剥掉）。
      if (conversation.phone && !conversation.phone.dm && !isDirector && !liveTheater(conversationId)) {
        const adminTag = takePhoneAdminTag(cleanOutput || output).tag
        const action = resolvePhoneAdminAction(adminTag, { speakerId: speaker.id, adminIds: phoneAdminIds(conversation.phone.admins, conversation.participantIds), members: (conversation.participantIds || []).map((id) => ({ id, name: characters.find((item) => item.id === id)?.name || '' })), userName: identity.name, userNames: identities.map((item) => item.name) })
        if (action) phoneAdminRef.current = { conversationId, byId: speaker.id, action }
        // v450 愿望板：【记下：名字｜愿望】只认管理员的；对着最新的板去重后直接记上（不发消息、不私聊她）。
        const wishTags = takePhoneWishTags(cleanOutput || output).tags
        if (wishTags.length) {
          const wishInput = { speakerId: speaker.id, speakerName: speaker.name, adminIds: phoneAdminIds(conversation.phone.admins, conversation.participantIds), members: (conversation.participantIds || []).map((id) => ({ id, name: characters.find((item) => item.id === id)?.name || '' })), userName: identity.name, userNames: identities.map((item) => item.name) }
          setConversations((current) => current.map((item) => {
            if (item.id !== conversationId || !item.phone || item.phone.dm) return item
            const fresh = resolvePhoneWishes(wishTags, { ...wishInput, existing: readPhoneWishes(item.phone.wishes) })
            return fresh.length ? { ...item, phone: { ...item.phone, wishes: [...readPhoneWishes(item.phone.wishes), ...fresh] } } : item
          }))
        }
      }
      const scheduleEdit = scheduleEnabled && conversation.phone && !isDirector ? applyScheduleEdit(speaker.id, cleanOutput || output) : null
      let visibleOutput = isDirector
        ? normalizeDirectorStatusOutput(cleanOutput || output)
        : conversation.phone ? stripPhoneSkipTag(stripPhoneWishTags(stripPhoneAdminTags(cleanPhoneOutput(cleanOutput || output) || phoneLockCommand?.text || cleanOutput || output)))
        : cleanOutput || output
      if (conversation.phone) visibleOutput = stripScheduleTags(visibleOutput)
      if (!isDirector) visibleOutput = stripReactionTag(visibleOutput)
      // v432：有客串者时模型偶尔照着历史在段首写【自己的名字｜…】，剥掉。
      if (!conversation.phone && !isDirector && canHostCameos(conversation) && (speakingCameo || cameoActive({ ...conversation, messages: nextMessages }, characters))) {
        visibleOutput = visibleOutput.replace(new RegExp(`^\\s*【${speaker.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:｜[^】\\n]*)?】[ \\t]*\\n?`), '')
      }
      let backstageNoteText = ''
      if (!conversation.phone && !isDirector) {
        const extracted = extractBackstageNote(visibleOutput)
        visibleOutput = extracted.text
        backstageNoteText = extracted.note
      }
      if (conversation.phone && !conversation.phone.dm && !isDirector) {
        if (phoneVotingRef.current) {
          const voted = parsePhoneVote(visibleOutput)
          visibleOutput = voted.text
          phoneLastVoteRef.current = voted.vote
        } else if (conversation.phone.allowKick === false || liveTheater(conversationId)) {   // v453 戏里不发起踢人
          visibleOutput = stripPhoneKickTag(visibleOutput)
        } else {
          const kick = parsePhoneKick(visibleOutput, (conversation.participantIds || []).map((id) => ({ id, name: characters.find((item) => item.id === id)?.name || '' })), speaker.id)
          if (kick) {
            visibleOutput = kick.text
            if (kick.targetId) phoneKickRef.current = { conversationId, targetId: kick.targetId, byId: speaker.id, reason: kick.reason }
          }
        }
      }
      const theaterNow = Boolean(conversation.phone && !conversation.phone.dm && liveTheater(conversationId))   // v453 戏里不退群
      if (conversation.phone && !conversation.phone.dm && !isDirector && (conversation.phone.allowQuit === false || theaterNow)) visibleOutput = stripPhoneQuitTag(visibleOutput)
      const phoneQuit = conversation.phone && !conversation.phone.dm && !isDirector && conversation.phone.allowQuit !== false && !theaterNow ? parsePhoneQuit(visibleOutput, speaker.name) : null
      if (phoneQuit) {
        visibleOutput = phoneQuit.text
        writePoints(addPoints(readPoints(), speaker.id, -20, `退群${phoneQuit.reason ? `：${phoneQuit.reason}` : ''}`, Date.now()))
        phoneQuitRef.current.add(`${conversationId}:${speaker.id}`)
        setConversations((current) => current.map((item) => {
          if (item.id !== conversationId || !item.phone) return item
          const bindings = { ...item.phone.bindings }
          delete bindings[speaker.id]
          return { ...item, participantIds: (item.participantIds || []).filter((id) => id !== speaker.id), phone: { ...item.phone, bindings, left: { ...(item.phone.left || {}), [speaker.id]: { at: Date.now(), reason: phoneQuit.reason } } } }
        }))
      }
      if (conversation.phone && !conversation.phone.dm && !isDirector) {
        if (conversation.phone.allowForumShare === false) visibleOutput = stripPhoneForumShareTag(visibleOutput)
        else {
          const forumShare = parsePhoneForumShare(visibleOutput)
          if (forumShare) {
            const thread = findForumThread(forumThreadsRef.current, forumShare.key)
            const floor = thread && forumShare.floor > 1 && forumShare.floor - 2 < thread.floors.length ? forumShare.floor : 1
            const card = thread ? forumShareText(thread, floor, (id) => id === FORUM_USER ? identity.name : characters.find((item) => item.id === id)?.name || '已离开的角色') : ''
            visibleOutput = card ? `${forumShare.text}\n\n${card}`.trim() : forumShare.text
          }
        }
      }
      let takeoutOrder: TakeoutOrder | null = null
      if (conversation.phone && !isDirector) {
        // v474 外卖：【外卖：店名｜菜｜金额｜备注】→ 这条消息上的外卖卡片，从他金币扣（不够就赊账）；2 小时内同一会话只认一单。
        const takeout = applyTakeoutTag(visibleOutput, { speakerId: speaker.id, speakerName: speaker.name, userName: identity.name, points: readPoints(), messages: conversationsRef.current.find((item) => item.id === conversationId)?.messages || nextMessages, now: Date.now() })
        visibleOutput = takeout.text
        if (takeout.order) { takeoutOrder = takeout.order; writePoints(takeout.points) }
      }
      let gameInvite: GameInvite | null = null
      if (conversation.phone && !isDirector) {
        // v479 群友张罗开局：【开局：锄大地｜名字】→ 邀请卡，她点「来！」才开；私聊、正在玩、3 小时内邀过就只删标签。
        const live = conversationsRef.current.find((item) => item.id === conversationId)
        const invite = applyGameInviteTag(visibleOutput, { speakerId: speaker.id, speakerName: speaker.name, members: conversation.phone.dm ? [] : (live?.participantIds || []).filter((id) => !isPhoneHeld(live?.phone?.holding, id)).map((id) => ({ id, name: characters.find((item) => item.id === id)?.name || '' })), messages: live?.messages || nextMessages, busy: Boolean(conversation.phone.dm || readBigTwo(live?.phone?.bigTwo) || readUndercover(live?.phone?.undercover)), now: Date.now() })
        visibleOutput = invite.text
        gameInvite = invite.invite
      }
      if (conversation.phone && !isDirector) {
        const mates = (conversation.participantIds || []).map((id) => ({ id, name: characters.find((item) => item.id === id)?.name || '' }))
        visibleOutput = applyPatTags(visibleOutput, { id: speaker.id, name: speaker.name }, mates, identity.name)
        {
          const packets = applyRedPacketTags(visibleOutput, { conversationId, speakerId: speaker.id, speakerName: speaker.name, points: readPoints(), packets: readRedPackets(), now: Date.now(), autoGrab: true })
          if (packets.changed) { writePoints(packets.points); writeRedPackets(packets.packets) }
          visibleOutput = packets.text
        }
      }
      if (conversation.phone && !isDirector && visibleOutput.trim()) {
        const pointsBefore = readPoints()
        const points = applyMessagePoints(pointsBefore, speaker.id, visibleOutput, Date.now(), { checkedInHere: checkedInToday((conversationsRef.current.find((item) => item.id === conversationId)?.messages || nextMessages).filter((item) => item.id !== assistantMessage.id), speaker.id, Date.now()) })
        const shopMates = [...new Set([...(conversation.participantIds || []), ...conversations.filter((item) => item.phone && !item.phone.dm).flatMap((item) => item.participantIds || [])])].map((id) => ({ id, name: characters.find((item) => item.id === id)?.name || '' })).filter((item) => item.name)
        const shop = applyShopTags({ points: points.state, shop: readShop(), buyerId: speaker.id, buyerName: speaker.name, mates: shopMates, text: points.text, at: Date.now() })
        const pardon = applyPardons(pointsBefore, shop.points, shop.shop, speaker.id, shop.text, Date.now())
        let shopState = pardon.shop
        let shopText = pardon.text
        if (phoneLockCommand) {
          const ticket = spendLockTicket(shopState, speaker.id, Date.now(), phoneLockCommand.minutes)
          if (ticket.ok) { shopState = ticket.shop; shopText = `${shopText}\n🔒 用掉一张锁屏券` }
          else { phoneLockDenied = true; shopText = `${shopText}\n🔒 想锁屏，但${ticket.reason}` }
        }
        writePoints(pardon.points)
        writeShop(shopState)
        shopText = fixStageMentions(shopText, identities.map((item) => item.name), identityFor(conversation).name)
        const pool = takeWishPoolTags(shopText)
        if (pool.lines.length) {
          const poolOwner = speaker.id
          setCharacters((current) => current.map((item) => item.id === poolOwner ? pool.lines.reduce((card, line) => addWishPoolLine(card, `${item.name}续写：${line}`, identity.name), item) : item))
        }
        visibleOutput = pool.text
        if (!conversation.phone.dm && shop.bought.some((item) => item.effect === 'whisper')) {
          const whisperFrom = speaker.id
          window.setTimeout(() => { void runPhoneDmFrom(whisperFrom, Date.now(), `你刚在群里买了一张「悄悄话券」，现在单独私聊${identity.name}，说一段只想让她一个人听的话。用自己的语气，1—3 条短消息。不要催她吃饭喝水睡觉。`).catch(() => undefined) }, 2500)
        }
        if (points.redeemed.includes('论坛置顶')) {
          const mine = [...forumThreadsRef.current].filter((thread) => thread.authorId === speaker.id).sort((a, b) => b.createdAt - a.createdAt)[0]
          if (mine) {
            const threads = forumThreadsRef.current.map((thread) => thread.id === mine.id ? { ...thread, pinned: true } : thread)
            forumThreadsRef.current = threads
            void durableSet('weijing.forum', threads.slice(0, 300))
            window.dispatchEvent(new CustomEvent(FORUM_UPDATED_EVENT, { detail: threads }))
          }
        }
      }
      const statusFallback = requiresCharacterStatus
        ? buildStatusFallback(capturedCharacter, identity.name, {
          output: visibleOutput,
          previousStatusContent: latestStatusContent(nextMessages, statusTag, capturedCharacter.id),
        })
        : null
      const statusOutput = requiresCharacterStatus && statusFallback
        ? placeStatusBlock(
          completeStatusBlock(visibleOutput, statusTag, statusFallback.content, statusFallback.fields),
          statusTag,
          statusPlacementFromRules(capturedCharacter.beautificationProtocol || '', capturedCharacter.postHistoryInstructions || '', capturedCharacter.systemPrompt || ''),
        )
        : visibleOutput
      const stagedOutput = storedRelationshipStage ? enforceRelationshipStageFloor(statusOutput, storedRelationshipStage) : statusOutput
      // v303：安排点名要配的图，模型漏写标签时自动补上。
      const finalOutput = withInnerVoice(ensurePlotImageTags(stagedOutput, capturedTemporaryPlot?.images, capturedTemporaryPlot?.text), phoneInnerVoice)
      if (controller.signal.aborted) throw new Error('回复已停止')
      if (mutedAway()) return nextMessages
      const reportedRelationshipStage = capturedCharacter.name === '顾霆深' ? extractRelationshipStage(finalOutput) : undefined
      const nextRelationshipStage = Math.max(storedRelationshipStage || 0, reportedRelationshipStage || 0)
      // v284 幕后配图：正文里 [配图:名字] 用到的图存到这条消息上；重生成时保留旧版本用过的图。
      const usedImages = usedPlotImages(finalOutput, capturedTemporaryPlot?.images)
      const keptPlotImages = mergePlotImages(requestOptions.replacement?.plotImages, usedImages)
      const generatedMessage: Message = { ...assistantMessage, text: finalOutput, finishReason: completion.finishReason, ...(keptPlotImages ? { plotImages: keptPlotImages } : {}), ...(stageSceneForMessage ? { stageScene: stageSceneForMessage } : {}), ...(takeoutOrder ? { takeout: takeoutOrder } : requestOptions.replacement?.takeout ? { takeout: requestOptions.replacement.takeout } : {}), ...(gameInvite ? { gameInvite } : requestOptions.replacement?.gameInvite ? { gameInvite: requestOptions.replacement.gameInvite } : {}) }
      const scheduleNotice: Message | null = scheduleEdit ? { id: nextMessageId([...nextMessages, generatedMessage]), role: 'assistant', text: `${speaker.name} 把「${scheduleEdit.item.title}」加进了日程`, phoneNotice: true } : null
      // v202：新剧情卡里点的歌在歌单里就自动切过去（每条只触发一次，历史消息不触发）。
      if (filmCardEnabled && !conversation.phone && !isDirector) autoPlayFilmSong(assistantMessage.id, finalOutput)
      if (phoneLockCommand && !phoneLockDenied) setPhoneLock({ until: Date.now() + phoneLockCommand.minutes * 60000, startedAt: Date.now(), byId: speaker.id, byName: speaker.name, reason: phoneLockCommand.reason })
      const completedMessage = requestOptions.replacement ? appendReplyAlternative(requestOptions.replacement, generatedMessage) : generatedMessage
      // v250 图记：他看完本轮新图写的 [图记:…]（界面已剥掉）存到她那张图上；之后的请求只带这一行。
      const imageMemo = requestOptions.continueWithoutUser ? '' : extractImageMemo(output)
      const memoTurnIds = imageMemo ? new Set(currentImageTurn(nextMessages).map((index) => nextMessages[index].id)) : null
      // v447：贴到本轮请求时她最近那条（不是之后又发的新消息）。
      const reactionTargetId = modelReaction ? latestUserMessageId(nextMessages) : null
      const withModelReaction = <T extends Message>(list: T[]) => modelReaction && reactionTargetId !== null ? applyModelReaction(list, speaker.id, speaker.name, modelReaction, reactionTargetId) : list
      setConversations((current) => current.map((item) => item.id === conversationId ? {
        ...withoutUsedPlotImages(plotApplied ? consumeTemporaryPlot(item, capturedTemporaryPlot, conversation.historyRevision || 0) : item, usedImages),
        messages: [...withModelReaction((memoTurnIds ? withImageMemo(item.messages, (message) => memoTurnIds.has(message.id), imageMemo) : item.messages).map((message) => message.id === assistantMessage.id ? completedMessage : message.takeout && takeoutDelivered.some((entry) => entry.id === message.id) ? { ...message, takeout: { ...message.takeout, acked: true } } : message)), ...(scheduleNotice ? [scheduleNotice] : [])],
        relationshipStages: nextRelationshipStage ? { ...(item.relationshipStages || {}), [capturedCharacter.id]: nextRelationshipStage } : item.relationshipStages,
        backstageNotebook: backstageNoteText ? addBackstageNote(item.backstageNotebook, speaker.id, backstageNoteText, Date.now()) : item.backstageNotebook,
        updatedAt: Date.now(),
      } : item))
      if (backstageNoteText && conversation.backstageNotebook?.writerIds.includes(speaker.id)) setBackstageNotice({ conversationId, name: speaker.name, at: Date.now() })
      const completed = [...withModelReaction(nextMessages), completedMessage, ...(scheduleNotice ? [scheduleNotice] : [])]
      if (requestOptions.replacement) {
        setMemoryEntries((current) => replaceConversationMemories(current, conversationId, capturedCharacter.id, conversation.historyRevision || 0, snapshot.memories.map((entry) => ({ ...entry, historyRevision: conversation.historyRevision || 0 }))) as MemoryEntryMap)
        markStoryHistoryForReview(conversationId)
      }
      scheduleAutoContextCompression(conversationId)
      // 每次回复后：后台增量补语义索引（关着时什么也不做）
      scheduleSemanticIndex(3000)
      const summarizedCount = Math.min(conversation.memorySummarizedCount || 0, completed.length)
      if (speakingCameo) maybeExtractCameoMemory(conversationId, speaker.id, completed)
      else if (!isGroup && capturedMemoryConfig.autoEvery > 0 && completed.length - summarizedCount >= capturedMemoryConfig.autoEvery && capturedMemoryConfig.api.apiKey) summarizeMemory(completed, conversation, capturedCharacter)
      return completed
    } catch (error) {
      stopPhase()
      cancelQueuedStreamRender()
      if (requestOptions.rollbackConversation) {
        const rollback = requestOptions.rollbackConversation
        // Stop restores synchronously. An old request must not overwrite a
        // newer send that started after stop, or recreate a deleted chat.
        if (generationControllers.current.get(conversationId) !== controller) return rollback.messages
        setConversations((current) => current.map((item) => item.id === conversationId ? { ...rollback, temporaryPlot: item.temporaryPlot } : item))
        if (!controller.signal.aborted) setChatError(`重生成未成功，原回复与后续剧情已保留：${error instanceof Error ? error.message : '请求失败'}`)
        return rollback.messages
      }
      if (controller.signal.aborted) {
        if (mutedAway()) return nextMessages
        const sanitizedPartial = sanitizeAssistantOutput(output, { director: Boolean(conversation.directorCharacterId && speaker.id === conversation.directorCharacterId) })
        const partialOutput = conversation.phone ? phoneStreamPreview(sanitizedPartial) : stripReactionForStreaming(sanitizedPartial)
        setConversations((current) => current.map((item) => item.id === conversationId ? {
          ...item,
          messages: partialOutput
            ? item.messages.map((message) => message.id === assistantMessage.id ? { ...message, text: partialOutput } : message)
            : item.messages.filter((message) => message.id !== assistantMessage.id),
        } : item))
        return partialOutput ? [...nextMessages, { ...assistantMessage, text: partialOutput }] : nextMessages
      } else {
        const message = error instanceof Error ? error.message : '聊天请求失败'
        const requestContext = error instanceof ChatApiError ? `（请求：${apiRequestContext(resolvedSpeakerApi)}）` : ''
        const sanitizedPartial = sanitizeAssistantOutput(output, { director: Boolean(conversation.directorCharacterId && speaker.id === conversation.directorCharacterId) })
        const partialOutput = conversation.phone ? phoneStreamPreview(sanitizedPartial) : stripReactionForStreaming(sanitizedPartial)
        setChatError(`${message}${requestContext}`)
        if (partialOutput) {
          setConversations((current) => current.map((item) => item.id === conversationId ? {
            ...item,
            messages: item.messages.map((entry) => entry.id === assistantMessage.id ? { ...entry, text: partialOutput, finishReason: 'connection_interrupted' } : entry),
            updatedAt: Date.now(),
          } : item))
          return [...nextMessages, { ...assistantMessage, text: partialOutput, finishReason: 'connection_interrupted' }]
        }
        const latestPhone = conversationsRef.current.find((item) => item.id === conversationId)?.phone
        if (conversation.phone) phoneFailRef.current = { conversationId, speakerId: speaker.id, reason: message }
        // v455 小剧场里演员没写出来：就算这个群关了「没连上」提示也留一行（群里收在卡里看不到，窗口里画成「X这段没写出来 · 重新生成」）。
        const castFailed = Boolean(readPhoneTheater(latestPhone?.theater)?.castIds.includes(speaker.id))
        if (conversation.phone && !conversation.phone.dm && (!latestPhone?.muteFailNotice || castFailed)) {
          const failedMessage: Message = { ...assistantMessage, text: `⚠️ ${speaker.name}${/只回了 \[不接话\]/.test(message) ? '没回出来' : '没连上'}（${shortFailReason(message)}）· 点一下重试`, phoneNotice: true, finishReason: 'request_failed' }
          setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, messages: item.messages.map((entry) => entry.id === assistantMessage.id ? failedMessage : entry) } : item))
          return [...nextMessages, failedMessage]
        }
        setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, messages: item.messages.filter((entry) => entry.id !== assistantMessage.id) } : item))
        return nextMessages
      }
    } finally {
      { const left = (busyChannelsRef.current.get(busyKey) || 1) - 1; if (left > 0) busyChannelsRef.current.set(busyKey, left); else busyChannelsRef.current.delete(busyKey) }
      if (refreshAvatarsAfterReply) window.setTimeout(refreshAvatarsAfterReply, 1500)
      stopPhase()
      cancelQueuedStreamRender()
      if (generationRollbacks.current.get(conversationId)?.controller === controller) generationRollbacks.current.delete(conversationId)
      if (generationControllers.current.get(conversationId) === controller) {
        generationControllers.current.delete(conversationId)
        generationSpeakerRef.current.delete(conversationId)
        setGeneratingIds((current) => current.filter((id) => id !== conversationId))
      }
    }
  }

  /** fromChat：从这个群聊天页「＋」送的（v495 那个群正用「其他身份」说话时，礼物以身份名义送）。 */
  const sendPhoneGift = async (item: PhoneGiftItem, character: Character, note: string, destinationId: string, fromChat = false) => {
    const group = destinationId === 'dm' ? undefined : conversations.find((entry) => entry.id === destinationId && entry.phone && !entry.phone.dm && entry.participantIds?.includes(character.id))
    const direct = conversations.find((entry) => entry.id === destinationId && entry.phone?.dm && entry.participantIds?.[0] === character.id)
    const conversation = group || direct || phoneDmConversation(character.id)
    if (!conversation) throw new Error('没有找到这个角色。')
    const now = Date.now()
    const sender = group && fromChat ? phoneCardSender((conversationsRef.current.find((entry) => entry.id === group.id) || group).phone, phoneIdentity.name) : { alt: undefined, name: phoneIdentity.name, fields: {} }
    const added = addPhoneGift(readPhoneGifts(), character.id, item, note, now, sender.alt?.name)
    writePhoneGifts(added.state)
    const giftMessage: Message = {
      id: nextMessageId(conversation.messages),
      role: 'user',
      text: phoneGiftMessage(sender.name, character.name, item, note),
      ...sender.fields,
    }
    const nextMessages = [...conversation.messages, giftMessage]
    setConversations((current) => current.some((entry) => entry.id === conversation.id)
      ? current.map((entry) => entry.id === conversation.id ? { ...entry, messages: nextMessages, updatedAt: now } : entry)
      : [...current, { ...conversation, messages: nextMessages, updatedAt: now }])
    setActiveId(character.id)
    setActiveConversationId(conversation.id)
    replacePage('chat')
    const completed = await generateAssistant(
      conversation,
      nextMessages,
      character,
      conversationApiFor(conversation, character.id, api),
      { explicitlyMentioned: Boolean(group), phoneNudge: phoneGiftReactionPrompt(phoneIdentity.name, item, note, Boolean(group), sender.alt ? { name: sender.alt.name, gender: sender.alt.gender } : undefined) },
    )
    const reply = [...completed].reverse().find((message) => message.role === 'assistant' && message.characterId === character.id && !message.phoneNotice && !isPendingAssistantText(message.text))
    if (reply) writePhoneGifts(setPhoneGiftReaction(readPhoneGifts(), added.record.id, cleanPhoneOutput(reply.text)))
  }

  /**
   * 小手机一轮（v414 照顾祁砚 1.0.124 群聊 + 1.0.121 连发；v417 像真人微信群）：先回的由 planPhoneGroupTurn 定（@ 了谁就全是谁，不限人数；没 @ 就打分挑一个），
   * 之后每回完一条由 pickNextPhoneSpeaker 挑下一个接话的（可 [不接话]），连着 PHONE_GROUP_DECLINES_TO_END 个人不接 / 掷出来没人接就停；
   * 隐藏上限 PHONE_GROUP_CEILING 次请求。一个一个请、从不并发，人和人之间停一小会儿（phoneReplyGap）；出错 / 停止 → 后面的人不再请。
   * 私聊 = 只有那一个人。continueWithoutUser = 她没说话，让大家自己聊几句。order = 游戏等指定好的顺序（不限次、不叫人、不跳过）。
   */
  // ---------- v418 小手机群聊禁言 ----------
  const memberName = (id: string) => characters.find((item) => item.id === id)?.name || '某人'
  /** 到期的禁言收掉，聊天里留一行「秦放的禁言已到期」。local = 这一轮手里的消息（有就一起接上并返回）。 */
  const sweepPhoneMuteExpiry = (conversationId: string, local?: Message[]) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const mutes = live?.phone?.mutes
    if (!live?.phone || live.phone.dm || !mutes || !Object.keys(mutes).length) return local || live?.messages || []
    const swept = sweepPhoneMutes(mutes, Date.now())
    if (!swept.expired.length) return local || live.messages
    const userName = identityFor(live).name
    let id = Math.max(nextMessageId(live.messages), nextMessageId(local || live.messages))
    const lines: Message[] = swept.expired.map((targetId) => phoneMuteMessage(id++, 'expire', { userName, targetId, targetName: memberName(targetId) }))
    const kept = swept.mutes
    const keptMap = Object.keys(kept).length ? kept : undefined
    conversationsRef.current = conversationsRef.current.map((item) => item.id === conversationId && item.phone ? { ...item, phone: { ...item.phone, mutes: keptMap }, messages: [...item.messages, ...lines] } : item)
    setConversations((current) => current.map((item) => item.id === conversationId && item.phone ? { ...item, phone: { ...item.phone, mutes: keptMap }, messages: [...item.messages, ...lines], updatedAt: Date.now() } : item))
    return [...(local || live.messages), ...lines]
  }
  /** 她禁言 / 解除某个群友：改 phone.mutes，聊天里留一行灰字；他正在回 → 这条丢掉。 */
  const setPhoneMemberMute = (conversationId: string, targetId: string, durationKey: string | null, reason = '', byAdmin?: string) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    if (!live?.phone || live.phone.dm) return
    const now = Date.now()
    const userName = identityFor(live).name
    const targetName = memberName(targetId)
    const mutes: PhoneMuteMap = { ...(live.phone.mutes || {}) }
    let line: Message
    if (durationKey) {
      const mute = createPhoneMute(durationKey, now, reason)
      mutes[targetId] = mute
      line = byAdmin ? phoneAdminMessage(nextMessageId(live.messages), { kind: 'mute', targetId, targetName, durationKey, reason: mute.reason || '' }, byAdmin) : phoneMuteMessage(nextMessageId(live.messages), 'mute', { userName, targetId, targetName, label: mute.label, reason: mute.reason })
      if (generationSpeakerRef.current.get(conversationId) === targetId && generationControllers.current.has(conversationId)) {
        phoneMuteDropRef.current.add(`${conversationId}:${targetId}`)
        generationControllers.current.get(conversationId)?.abort()   // 只停他这一条，这一轮别人照常
      }
    } else {
      if (!mutes[targetId]) return
      delete mutes[targetId]
      line = phoneMuteMessage(nextMessageId(live.messages), 'unmute', { userName, targetId, targetName })
    }
    const nextMutes = Object.keys(mutes).length ? mutes : undefined
    conversationsRef.current = conversationsRef.current.map((item) => item.id === conversationId && item.phone ? { ...item, phone: { ...item.phone, mutes: nextMutes }, messages: [...item.messages, line] } : item)
    setConversations((current) => current.map((item) => item.id === conversationId && item.phone ? { ...item, phone: { ...item.phone, mutes: nextMutes }, messages: [...item.messages, line], updatedAt: now } : item))
    requestChatLatestScroll(conversationId)
  }

  // ---------- v419 小手机群聊移出 + 留置区 ----------
  /** ref 和 state 一起改（一轮聊天进行中也能马上读到）。 */
  const patchPhoneConversation = (conversationId: string, fn: (item: Conversation) => Conversation) => {
    conversationsRef.current = conversationsRef.current.map((item) => item.id === conversationId && item.phone ? fn(item) : item)
    setConversations((current) => current.map((item) => item.id === conversationId && item.phone ? { ...fn(item), updatedAt: Date.now() } : item))
  }
  /** v497 她在论坛发了新帖：对应群聊插一条灰字（不发请求），下一次群里正常回复时动态段把它标成 🆕。 */
  const noticeForumPost = (thread: ForumThread) => {
    const text = forumPostNoticeText(thread, phoneIdentity.name)
    for (const id of forumNoticeTargets(conversationsRef.current, thread)) {
      patchPhoneConversation(id, (item) => item.messages.some((message) => message.phoneForumPost?.threadId === thread.id) ? item : { ...item, messages: [...item.messages, { id: nextMessageId(item.messages), role: 'assistant', text, phoneNotice: true, phoneForumPost: { threadId: thread.id } }] })
    }
  }
  /** v489 小手机群「我的其他身份」：存 / 删 / 切换。切换不改 updatedAt（不把群顶到列表最上面）。 */
  const savePhoneAltFor = (conversationId: string, alt: PhoneAlt) => patchPhoneConversation(conversationId, (item) => item.phone && !item.phone.dm ? { ...item, phone: { ...item.phone, ...savePhoneAlt(item.phone, alt) } } : item)
  const removePhoneAltFor = (conversationId: string, altId: string) => patchPhoneConversation(conversationId, (item) => item.phone && !item.phone.dm ? { ...item, phone: { ...item.phone, ...removePhoneAlt(item.phone, altId) } } : item)
  // v490 稳定引用：浮动小圆点是 memo 组件，回调不变它就不跟着 App 重画（只读 ref 和 setter）。
  const setPhoneSpeakingAs = useCallback((conversationId: string, altId: string | undefined) => {
    const apply = (item: Conversation): Conversation => {
      if (item.id !== conversationId || !item.phone || item.phone.dm) return item
      const { speakingAs: _old, ...phone } = item.phone
      void _old
      return { ...item, phone: altId ? { ...phone, speakingAs: altId } : phone }
    }
    conversationsRef.current = conversationsRef.current.map(apply)
    setConversations((current) => current.map(apply))
  }, [])
  const phoneConversationBusy = (conversationId: string) => generationControllers.current.has(conversationId) || phoneTurnRunningRef.current.has(conversationId)
  /** 她把某个群友移出群聊：从成员里拿掉（人数、谁来回都不算他），留一行灰字；角色、记忆、绑定、他说过的话都不动。 */
  const kickPhoneMember = (conversationId: string, targetId: string, reason = '', byAdmin?: string) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    if (!live?.phone || live.phone.dm || !(live.participantIds || []).includes(targetId) || isPhoneHeld(live.phone.holding, targetId)) return
    if ((live.participantIds || []).length <= 1) { if (!byAdmin) flashPhoneToast('群里至少留一个人'); return }
    const now = Date.now()
    const userName = identityFor(live).name
    const index = (live.participantIds || []).indexOf(targetId)
    const line: Message = byAdmin ? phoneAdminMessage(nextMessageId(live.messages), { kind: 'kick', targetId, targetName: memberName(targetId), durationKey: '', reason }, byAdmin) : phoneKickMessage(nextMessageId(live.messages), 'kick', { userName, targetId, targetName: memberName(targetId), reason })
    const held = createPhoneHeld(now, line.id, index, byAdmin ? `被管理员${byAdmin}移出${reason ? `：${reason}` : ''}` : reason)
    if (generationSpeakerRef.current.get(conversationId) === targetId && generationControllers.current.has(conversationId)) {
      phoneMuteDropRef.current.add(`${conversationId}:${targetId}`)
      generationControllers.current.get(conversationId)?.abort()   // 只停他这一条，这一轮别人照常
    }
    patchPhoneConversation(conversationId, (item) => ({ ...item, participantIds: removeMember(item.participantIds, targetId), messages: [...item.messages, line], phone: { ...item.phone!, holding: { ...(item.phone!.holding || {}), [targetId]: held } } }))
    requestChatLatestScroll(conversationId)
  }
  /** v448 管理员发言里的【踢出】/【禁言】：这条已经发出去了，现在执行（再核一次：对象还在群里、不是管理员、管理员自己也还在）。 */
  const runPhoneAdminAction = (conversationId: string, local: Message[]) => {
    const pending = phoneAdminRef.current
    phoneAdminRef.current = null
    if (!pending || pending.conversationId !== conversationId) return local
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    if (!live?.phone || live.phone.dm) return local
    const admins = phoneAdminIds(live.phone.admins, live.participantIds)
    const { action, byId } = pending
    if (!admins.includes(byId) || admins.includes(action.targetId) || action.targetId === byId || !(live.participantIds || []).includes(action.targetId) || isPhoneHeld(live.phone.holding, action.targetId)) return local
    if (action.kind === 'kick') kickPhoneMember(conversationId, action.targetId, action.reason, memberName(byId))
    else if (!isPhoneMuted(live.phone.mutes, action.targetId)) setPhoneMemberMute(conversationId, action.targetId, action.durationKey, action.reason, memberName(byId))
    return mergeMuteLines(local, conversationsRef.current.find((item) => item.id === conversationId)?.messages)
  }
  /** 拉回群 / 同意申请：放回原来的位置，留一行「秦放已重新加入群聊」。他的记忆和上下文一直都在。 */
  const rejoinPhoneMember = (conversationId: string, targetId: string) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const held = live?.phone?.holding?.[targetId]
    if (!live?.phone || !held) return
    const line: Message = phoneKickMessage(nextMessageId(live.messages), 'rejoin', { userName: identityFor(live).name, targetId, targetName: memberName(targetId) })
    const applyId = held.apply?.msgId
    phoneQuitRef.current.delete(`${conversationId}:${targetId}`)
    patchPhoneConversation(conversationId, (item) => {
      const { [targetId]: _back, ...rest } = item.phone!.holding || {}
      void _back
      return { ...item, participantIds: restoreMember(item.participantIds, targetId, held.index), messages: [...item.messages, line], phone: { ...item.phone!, holding: Object.keys(rest).length ? rest : undefined, ...(applyId !== undefined ? { kickOutcomes: { ...(item.phone!.kickOutcomes || {}), [String(applyId)]: 'approved' as const } } : {}) } }
    })
    requestChatLatestScroll(conversationId)
  }
  /** 拒绝申请：留一行「你拒绝了秦放的入群申请」，他接着留在留置区，5 分钟后再被叫醒。 */
  const rejectPhoneApply = (conversationId: string, targetId: string) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const held = live?.phone?.holding?.[targetId]
    if (!live?.phone || !held?.apply) return
    const now = Date.now()
    const line: Message = phoneKickMessage(nextMessageId(live.messages), 'reject', { userName: identityFor(live).name, targetId, targetName: memberName(targetId) })
    const applyId = held.apply.msgId
    patchPhoneConversation(conversationId, (item) => {
      const current = item.phone!.holding?.[targetId]
      if (!current) return item
      const { apply: _gone, ...kept } = current
      void _gone
      return { ...item, messages: [...item.messages, line], phone: { ...item.phone!, holding: { ...item.phone!.holding, [targetId]: { ...kept, wokeAt: now, rejected: (current.rejected || 0) + 1 } }, ...(applyId !== undefined ? { kickOutcomes: { ...(item.phone!.kickOutcomes || {}), [String(applyId)]: 'rejected' as const } } : {}) } }
    })
    requestChatLatestScroll(conversationId)
  }
  /** 彻底删除：只是从这个群的记录里拿掉（留置、绑定、渠道），角色本身、他说过的话都不删。 */
  const purgePhoneHeld = (conversationId: string, targetId: string) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const held = live?.phone?.holding?.[targetId]
    if (!live?.phone || !held) return
    if (!window.confirm(`把${memberName(targetId)}从这个群彻底删除？\n不会删除角色本身，他以前说过的话也留着；以后想拉他进群要在群设置里重新加。`)) return
    const applyId = held.apply?.msgId
    patchPhoneConversation(conversationId, (item) => {
      const phone = item.phone!
      const drop = <T,>(source: Record<string, T> | undefined) => { if (!source || !(targetId in source)) return source; const { [targetId]: _x, ...rest } = source; void _x; return rest }
      const holding = drop(phone.holding)
      return { ...item, participantApiIds: drop(item.participantApiIds), participantModelNames: drop(item.participantModelNames), phone: { ...phone, holding: holding && Object.keys(holding).length ? holding : undefined, bindings: drop(phone.bindings) || {}, moreBindings: drop(phone.moreBindings), storySeen: drop(phone.storySeen), mutes: drop(phone.mutes), ...(applyId !== undefined ? { kickOutcomes: { ...(phone.kickOutcomes || {}), [String(applyId)]: 'closed' as const } } : {}) } }
    })
  }
  /** 叫醒留置区里的一个人：一次请求，看被移出前的群聊 + 理由，自己决定写不写入群申请。 */
  const wakeHeldMember = async (conversationId: string, targetId: string) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const held = live?.phone?.holding?.[targetId]
    if (!live?.phone || !held || held.apply) return
    const now = Date.now()
    patchPhoneConversation(conversationId, (item) => item.phone!.holding?.[targetId] ? { ...item, phone: { ...item.phone!, holding: { ...item.phone!.holding, [targetId]: { ...item.phone!.holding[targetId], wokeAt: now } } } } : item)
    const speaker = characters.find((item) => item.id === targetId)
    if (!speaker) return
    const channel = conversationApiFor(live, targetId, api)
    if (!isApiChannelComplete(channel)) return
    const userName = identityFor(live).name
    const asMember = { ...live, participantIds: [...(live.participantIds || []), targetId] }
    const history = phonePromptHistory(live.messages.filter((message) => message.id <= held.kickId), 24, now).map((message) => message.phoneMute ? message.text : `${message.role === 'user' ? phoneAuthorName(message, userName, live.phone) : messageCharacterName(message, live)}：${message.text}`)
    const memories = [
      ...memoriesForConversationCharacter(asMember, speaker).filter((entry) => entry.enabled !== false && entry.content?.trim()).map((entry) => `${entry.title ? `${entry.title}：` : ''}${entry.content}`),
      ...(memoriesForConversation(memoryEntries, live.id, targetId, live.historyRevision || 0) as MemoryEntry[]).filter((entry) => entry.content?.trim()).map((entry) => `${entry.title ? `${entry.title}：` : ''}${entry.content}`),
    ]
    const messagesForModel = buildKickWakeMessages({ name: speaker.name, userName, groupTitle: live.title || '群聊', card: { description: speaker.description, personality: speaker.personality, scenario: speaker.scenario }, memories, history, reason: held.reason, rejected: held.rejected })
    let output = ''
    try {
      await completeChat({ api: channel, messages: messagesForModel, temperature, topP, maxTokens: Math.min(maxTokens, 1200), streaming: false, timeoutMs: 90_000, signal: new AbortController().signal, onDelta: (delta) => { output += delta } })
    } catch { return }
    const text = parseKickWakeReply(cleanPhoneOutput(sanitizeAssistantOutput(output)), speaker.name)
    if (!text) return
    patchPhoneConversation(conversationId, (item) => {
      const current = item.phone!.holding?.[targetId]
      if (!current || current.at !== held.at || current.apply) return item   // 等的时候被拉回 / 删掉了
      return { ...item, phone: { ...item.phone!, holding: { ...item.phone!.holding, [targetId]: { ...current, apply: { text, at: Date.now() } } } } }
    })
    postPhoneApplies(conversationId)
  }
  /** v450 愿望板「重新整理」：用管理员那一份渠道，一次请求重读最近 3 天（≤200 条）群聊 + 现在的板，补漏记的。不改她选的状态、不删她的条目。 */
  const recheckPhoneWishes = async (conversationId: string): Promise<string> => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    if (!live?.phone || live.phone.dm) return phoneWishRecheckToast({ error: '只有群聊有愿望板' })
    const admins = phoneAdminIds(live.phone.admins, live.participantIds)
    const adminId = admins.find((id) => characters.some((item) => item.id === id))
    if (!adminId) return phoneWishRecheckToast({ error: '这个群还没有管理员' })
    const channel = conversationApiFor(live, adminId, api)
    if (!isApiChannelComplete(channel)) return phoneWishRecheckToast({ error: '管理员的渠道没配好' })
    const userName = identityFor(live).name
    const members = (live.participantIds || []).map((id) => ({ id, name: characters.find((item) => item.id === id)?.name || '' })).filter((item) => item.name)
    const now = Date.now()
    const history = selectPhoneWishRecheckLines(live.messages.map((message) => ({ at: messageTime(message, now) || 0, author: message.role === 'user' ? phoneAuthorName(message, userName, live.phone) : messageCharacterName(message, live), text: message.text || '', fromUser: !message.asAlt && message.role === 'user', notice: Boolean(message.phoneNotice || message.phoneMute || message.phoneKickApply || theaterOfMessage(live.phone, message.id)) })), now)   // v453 小剧场里的戏不算愿望
    if (!history.length) return phoneWishRecheckToast({ error: '最近三天群里没有聊天' })
    const messagesForModel = buildPhoneWishRecheckMessages({ adminName: memberName(adminId), userName, memberNames: members.map((item) => item.name), history, board: readPhoneWishes(live.phone.wishes) })
    let found: ReturnType<typeof parsePhoneWishRecheck> = null
    let lastError = ''
    for (let attempt = 0; attempt < 2 && found === null; attempt += 1) {   // 空回复 / 读不出 JSON 再试一次
      let output = ''
      try {
        await completeChat({ api: channel, messages: messagesForModel, temperature: 0.3, topP, maxTokens: Math.max(1200, Math.min(maxTokens, 2400)) * (attempt ? 2 : 1), streaming: false, timeoutMs: 90_000, signal: new AbortController().signal, onDelta: (delta) => { output += delta } })
      } catch (error) {
        lastError = error instanceof Error ? error.message.slice(0, 60) : '请求失败'
        break
      }
      found = parsePhoneWishRecheck(output)
      if (found === null) lastError = output.replace(/<think>[\s\S]*?<\/think>/gi, '').trim() ? '回复读不懂' : '模型返回了空内容'
    }
    if (found === null) return phoneWishRecheckToast({ error: lastError || '模型没回' })
    const tags = found
    const mergeInput = { adminId, adminName: memberName(adminId), members, userName, userNames: identities.map((who) => who.name), now: Date.now() }
    // 提示用最新数据算一次；真正写入在更新函数里对着那一刻的板再算（等的时候她可能改过状态）。
    const latest = conversationsRef.current.find((item) => item.id === conversationId)
    const preview = mergePhoneWishRecheck(latest?.phone?.wishes, tags, mergeInput)
    setConversations((current) => current.map((item) => {
      if (item.id !== conversationId || !item.phone || item.phone.dm) return item
      const merged = mergePhoneWishRecheck(item.phone.wishes, tags, mergeInput)
      return merged.added || merged.merged ? { ...item, phone: { ...item.phone, wishes: merged.wishes } } : item
    }))
    const result = { added: preview.added, merged: preview.merged }
    return phoneWishRecheckToast(result)
  }
  // ---------- v493 查 TA 的手机 ----------
  useEffect(() => { setPhonePeekFor(null) }, [activeConversationId])   // 换了聊天就收起
  /** 用这段私聊的渠道 / 模型请求一次，结果存 weijing.phonePeek。返回字符串 = 失败原因（含原文）。渠道正在回复时先排队。 */
  const generatePhonePeek = async (conversationId: string, onPhase: (phase: PeekPhase) => void): Promise<string | void> => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const charId = live?.phone?.dm ? live.participantIds?.[0] : undefined
    const who = charId ? characters.find((item) => item.id === charId) : undefined
    if (!live || !charId || !who) return peekFailText('只有小手机私聊能查')
    if (peekInflightRef.current.has(charId)) return peekFailText('上一次还在生成')
    const channel = conversationApiFor(live, charId, api)
    if (!isApiChannelComplete(channel)) return peekFailText(`${who.name}的渠道没配好`)
    peekInflightRef.current.add(charId)
    try {
      // 不加并发：这条渠道（或这段私聊）正在回复就等它回完。
      const key = peekChannelKey(channel)
      const waitUntil = Date.now() + 4 * 60_000
      while (busyChannelsRef.current.has(key) || generationControllers.current.has(conversationId)) {
        onPhase('waiting')
        if (Date.now() > waitUntil) return peekFailText('等太久了：这个渠道一直在回复，稍后再点 ↻')
        await new Promise((resolve) => window.setTimeout(resolve, 800))
      }
      onPhase('loading')
      const userName = identityFor(live).name
      const now = Date.now()
      const clean = (text: string) => cleanPhoneOutput(sanitizeAssistantOutput(text || '')).replace(/\s+/g, ' ').trim()
      const spoken = (message: Message) => (message.role === 'user' || message.role === 'assistant') && !message.phoneNotice && !message.phoneMute && Boolean((message.text || '').trim()) && !/^(?:正在回应|正在等待模型回复|正在连接模型|模型正在思考|正在整理回复)/.test((message.text || '').trim())
      const dmLines = live.messages.filter(spoken).slice(-30).map((message) => `${message.role === 'user' ? userName : who.name}：${message.role === 'user' ? (message.text || '').replace(/\s+/g, ' ') : clean(message.text || '')}`).filter((line) => !line.endsWith('：'))
      const groups = conversationsRef.current.filter((item) => item.phone && !item.phone.dm && item.participantIds?.includes(charId) && !isPhoneHeld(item.phone.holding, charId))
        .sort((left, right) => right.updatedAt - left.updatedAt).slice(0, 2)
      const groupBlocks = groups.map((group) => ({ title: shownTitle(group), lines: group.messages.filter(spoken).slice(-16).map((message) => `${message.role === 'user' ? phoneAuthorName(message, userName, group.phone) : memberName(message.characterId || '')}：${message.role === 'user' ? (message.text || '').replace(/\s+/g, ' ') : clean(message.text || '')}`) }))
      const mateIds = [...new Set(groups.flatMap((group) => group.participantIds || []))].filter((id) => id !== charId)
      const contacts = mateIds.map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item)).map((item) => ({ name: item.name, brief: item.tagline || item.description }))
      // 和她的关系 / 记忆：他绑的戏（摘要 + 角色记忆 + 长期记忆）+ 这段私聊的较早摘要。只带摘要，不带原文档案。
      const boundIds = (() => { const own = phoneBoundIds(live.phone, charId); if (own.length) return own; const other = conversationsRef.current.find((item) => item.phone && !item.phone.dm && phoneBoundIds(item.phone, charId).length); return other ? phoneBoundIds(other.phone, charId) : [] })()
      const memories: string[] = []
      for (const bound of boundIds.map((id) => conversationsRef.current.find((item) => item.id === id)).filter((item): item is Conversation => Boolean(item)).slice(0, 2)) {
        if (bound.contextSummary?.trim()) memories.push(`剧情「${bound.title}」摘要：${bound.contextSummary.replace(/\s+/g, ' ').slice(0, 300)}`)
        for (const entry of [...memoriesForConversationCharacter(bound, who).filter((item) => item.enabled !== false), ...(memoriesForConversation(memoryEntries, bound.id, who.id, bound.historyRevision || 0) as MemoryEntry[])].slice(-8)) memories.push(`${entry.title ? `${entry.title}：` : ''}${entry.content}`)
      }
      if (live.contextSummary?.trim() && (live.contextSummaryRevision || 0) === (live.historyRevision || 0)) memories.push(`私聊较早摘要：${clean(live.contextSummary).slice(0, 300)}`)
      const messagesForModel = buildPhonePeekMessages({ name: who.name, tagline: who.tagline, description: who.description, personality: who.personality, userName, memories, dmLines, groups: groupBlocks, contacts, nowLabel: new Date(now).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }) })
      let lastError = ''
      for (let attempt = 0; attempt < 2; attempt += 1) {   // 空回复 / 读不出 JSON 再试一次（顺序请求，不并发）
        let output = ''
        try {
          await completeChat({ api: channel, messages: messagesForModel, temperature: 0.9, topP, maxTokens: Math.max(2400, Math.min(maxTokens, 4000)) * (attempt ? 2 : 1), streaming: false, timeoutMs: 120_000, firstActivityTimeoutMs: 90_000, signal: new AbortController().signal, onDelta: (delta) => { output += delta } })
        } catch (error) {
          return peekFailText('请求失败', error instanceof Error ? error.message : String(error))
        }
        const parsed = parsePhonePeek(output)
        if ('data' in parsed) {
          if (!writePeekStore(setPeekEntry(readPeekStore(), charId, { data: parsed.data, at: Date.now(), model: channel.modelName }))) return peekFailText('生成好了但存不进本机（存储空间满？）')
          return
        }
        lastError = parsed.error
      }
      return peekFailText(lastError || '模型没回')
    } finally {
      peekInflightRef.current.delete(charId)
    }
  }
  // ---------- v453 小剧场 ----------
  const liveTheater = (conversationId: string) => readPhoneTheater(conversationsRef.current.find((item) => item.id === conversationId)?.phone?.theater)
  /** 开演：留一行灰字、记下 theater；群里没人在回就让演员先开场。返回一句话 = 没开成（面板上显示）。 */
  const startPhoneTheater = (conversationId: string, draft: { castIds: string[]; background: string; title: string; time?: string; place?: string }, wishId?: string): string | void => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    if (!live?.phone || live.phone.dm) return '只有群聊能开小剧场'
    if (readPhoneTheater(live.phone.theater)) return '已经有一场在演了，先落幕'
    const memberIds = (live.participantIds || []).filter((id) => !isPhoneHeld(live.phone!.holding, id))
    const startId = nextMessageId(live.messages)
    const theater = createPhoneTheater({ ...draft, wishId, memberIds, startMsgId: startId })
    if ('error' in theater) return theater.error
    const line = phoneTheaterMessage(startId, 'start', { castNames: theater.castIds.map(memberName), background: theater.background, title: theater.title, userName: identityFor(live).name }) as Message
    patchPhoneConversation(conversationId, (item) => ({ ...item, messages: [...item.messages, line], phone: { ...item.phone!, theater } }))
    danmakuPaceRef.current.set(conversationId, { theaterId: theater.id, repliesSince: 0, lastAt: Date.now(), inFlight: false })
    setTheaterSheet(null)
    setStageView({ conversationId, theaterId: theater.id })   // v454 开演直接进小剧场窗口
    requestChatLatestScroll(conversationId)
    if (!phoneConversationBusy(conversationId)) {
      const fresh = conversationsRef.current.find((item) => item.id === conversationId)
      if (fresh) void runPhoneTurn(fresh, fresh.messages, { continueWithoutUser: true, theaterOpen: true }).catch((error) => setChatError(error instanceof Error ? error.message : '回复失败'))
    }
  }
  /** 落幕：灰字「小剧场落幕」，收进 theaters，连着的愿望标完成。正在回的那位不打断（停止会回滚整段对话，可能把落幕也撤掉）。 */
  const endPhoneTheaterNow = (conversationId: string) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const theater = readPhoneTheater(live?.phone?.theater)
    if (!live?.phone || !theater) return
    const lastId = live.messages[live.messages.length - 1]?.id ?? theater.startMsgId
    const line = phoneTheaterMessage(nextMessageId(live.messages), 'end', { castNames: theater.castIds.map(memberName), background: theater.background, title: theater.title, userName: identityFor(live).name }) as Message
    patchPhoneConversation(conversationId, (item) => item.phone?.theater ? { ...item, messages: [...item.messages, line], phone: endPhoneTheater(item.phone, Math.max(lastId, theater.startMsgId), Date.now()) } : item)
    danmakuPaceRef.current.delete(conversationId)
    setDanmaku((current) => current.conversationId === conversationId ? { conversationId: '', items: [] } : current)
    setStageView((current) => current?.conversationId === conversationId ? null : current)   // v454 落幕关窗口
    requestChatLatestScroll(conversationId)
  }
  /** v461 中途加人：台下的人（没被留置 / 禁言）拉上场，留一行「X 上场了」灰字（进所有人记录）；群里没人在回就让他马上入场。返回一句话 = 没加成。 */
  const addStageCast = (conversationId: string, id: string): string | void => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const theater = readPhoneTheater(live?.phone?.theater)
    if (!live?.phone || !theater) return '这场戏已经落幕了'
    if (isPhoneMuted(live.phone.mutes, id, Date.now())) return '禁言中的人拉不上来'
    const memberIds = (live.participantIds || []).filter((item) => !isPhoneHeld(live.phone!.holding, item))
    const lineId = nextMessageId(live.messages)
    const next = addTheaterCast(theater, id, memberIds, lineId)
    if ('error' in next) return next.error
    const line = phoneTheaterCastMessage(lineId, 'join', { targetId: id, name: memberName(id), userName: identityFor(live).name }) as Message
    patchPhoneConversation(conversationId, (item) => readPhoneTheater(item.phone?.theater)?.id === theater.id ? { ...item, messages: [...item.messages, line], phone: { ...item.phone!, theater: next } } : item)
    requestChatLatestScroll(conversationId)
    if (!phoneConversationBusy(conversationId)) {
      const fresh = conversationsRef.current.find((item) => item.id === conversationId)
      if (fresh) void runPhoneTurn(fresh, fresh.messages, { continueWithoutUser: true, order: [id] }).catch((error) => setChatError(error instanceof Error ? error.message : '回复失败'))
    }
  }
  /** v461 请下台：回台下看戏（之后不再开口），留一行「X 下台了」。至少留一个演员。 */
  const removeStageCast = (conversationId: string, id: string): string | void => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const theater = readPhoneTheater(live?.phone?.theater)
    if (!live?.phone || !theater) return '这场戏已经落幕了'
    const next = removeTheaterCast(theater, id)
    if ('error' in next) return next.error
    const line = phoneTheaterCastMessage(nextMessageId(live.messages), 'leave', { targetId: id, name: memberName(id), userName: identityFor(live).name }) as Message
    patchPhoneConversation(conversationId, (item) => readPhoneTheater(item.phone?.theater)?.id === theater.id ? { ...item, messages: [...item.messages, line], phone: { ...item.phone!, theater: next } } : item)
    requestChatLatestScroll(conversationId)
  }
  const togglePhoneDanmaku = (conversationId: string) => {
    const on = danmakuEnabled(conversationsRef.current.find((item) => item.id === conversationId)?.phone)
    patchPhoneConversation(conversationId, (item) => { const { theaterDanmakuOff: _old, ...phone } = item.phone!; void _old; return { ...item, phone: on ? { ...phone, theaterDanmakuOff: true } : phone } })
    if (on) setDanmaku((current) => current.conversationId === conversationId ? { conversationId: '', items: [] } : current)
  }
  const showPhoneDanmaku = (conversationId: string, list: PhoneDanmaku[]) => {
    const stamp = Date.now()
    const ids: string[] = []
    setDanmaku((current) => {
      const keep = current.conversationId === conversationId ? current.items : []
      const used = new Set(keep.map((item) => item.lane))
      const lanes = [0, 1, 2, 3].filter((lane) => !used.has(lane))
      const add = list.slice(0, Math.min(Math.max(0, DANMAKU_MAX_ITEMS - keep.length), lanes.length)).map((item, index) => ({ id: `dm-${stamp}-${index}`, name: item.name, text: item.text, lane: lanes[index], delay: index * 1400 }))
      add.forEach((item) => ids.push(item.id))
      return { conversationId, items: [...keep, ...add] }
    })
    // 兜底：animationend 没来（切后台等）也在 16 秒后拿掉。
    window.setTimeout(() => setDanmaku((current) => ({ ...current, items: current.items.filter((item) => !ids.includes(item.id)) })), 16_000)
  }
  /** v459 台下的人：群里、不在戏里、没被留置 / 禁言（弹幕请求和窗口里「台下 N 人在看」用同一份）。 */
  const danmakuAudienceOf = (live: Conversation | undefined, now = Date.now()) => {
    const theater = readPhoneTheater(live?.phone?.theater)
    if (!live?.phone || !theater) return []
    const members = (live.participantIds || []).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item) && !isPhoneHeld(live.phone!.holding, item!.id) && !isPhoneMuted(live.phone!.mutes, item!.id, now))
    return theaterAudience(members, theater)
  }
  const flashDanmakuNote = (conversationId: string, text: string, detail = '') => {
    const at = Date.now()
    setDanmakuNote({ conversationId, text, at, detail })
    // v460 小字 4 秒后变回「台下 N 人在看」，但详情留着：小字后面多个「!」可点开看原因。
    window.setTimeout(() => setDanmakuNote((current) => current?.at === at ? { ...current, text: '' } : current), DANMAKU_NOTE_MS)
    window.setTimeout(() => setDanmakuNote((current) => current?.at === at ? null : current), DANMAKU_DETAIL_MS)
  }
  /** v459 演员每写完一段（含窗口里重新生成）：记一笔，然后试着请一次弹幕（隔 ≥20 秒、一次一个；只差时间就排个定时）。 */
  const notePhoneTheaterReplies = (conversationId: string, replies: number, messages?: Message[]) => {
    const theater = liveTheater(conversationId)
    if (!theater) return
    const old = danmakuPaceRef.current.get(conversationId)
    const pace = old && old.theaterId === theater.id ? old : { theaterId: theater.id, repliesSince: 0, lastAt: theater.startedAt, inFlight: false }
    pace.repliesSince += replies
    danmakuPaceRef.current.set(conversationId, pace)
    void requestPhoneDanmaku(conversationId, messages)
  }
  const requestPhoneDanmaku = async (conversationId: string, messagesOverride?: Message[]) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const theater = readPhoneTheater(live?.phone?.theater)
    const pace = danmakuPaceRef.current.get(conversationId)
    if (!live?.phone || !theater || !pace || pace.theaterId !== theater.id) return
    const now = Date.now()
    const audience = danmakuAudienceOf(live, now)
    const gate = { enabled: danmakuEnabled(live.phone), inFlight: pace.inFlight, repliesSince: pace.repliesSince, lastAt: pace.lastAt, now, audience: audience.length }
    if (!shouldRequestDanmaku(gate)) {
      const wait = danmakuWaitMs(gate)
      if (wait !== null && wait > 0 && !pace.timer) pace.timer = window.setTimeout(() => { pace.timer = undefined; void requestPhoneDanmaku(conversationId) }, wait + 50)
      return
    }
    const routeIds = [...[...audience].sort(() => Math.random() - 0.5).map((item) => item.id), ...phoneAdminIds(live.phone.admins, live.participantIds)]
    const routeCandidates = routeIds.filter((id) => isApiChannelComplete(conversationApiFor(live, id, api)))
    pace.repliesSince = 0
    pace.lastAt = now
    if (!routeCandidates.length) { flashDanmakuNote(conversationId, '弹幕没连上：台下没人配好渠道', '台下的人和管理员都没有填全的渠道（地址 / key / 模型）。'); return }
    // v460 第二次换一条不同的渠道（有的话）；同一条渠道刚写完戏可能被限流。
    const channels: ApiChannel[] = []
    for (const id of routeCandidates) {
      const ch = conversationApiFor(live, id, api)
      if (!channels.some((item) => item.baseUrl === ch.baseUrl && item.modelName === ch.modelName && item.apiKey === ch.apiKey)) channels.push(ch)
      if (channels.length >= 2) break
    }
    pace.inFlight = true
    const userName = identityFor(live).name
    const source = messagesOverride && messagesOverride.length >= live.messages.length ? messagesOverride : live.messages
    const sceneLines = source.filter((message) => message.id > theater.startMsgId && !message.phoneNotice && (message.text || '').trim()).slice(-8).map((message) => {
      const body = message.role === 'user' ? message.text : cleanPhoneOutput(sanitizeAssistantOutput(message.text))
      return `${message.role === 'user' ? phoneAuthorName(message, userName, live.phone) : messageCharacterName(message, live)}：${Array.from(body.replace(/\s+/g, ' ').trim()).slice(0, 160).join('')}`
    })
    const messagesForModel = buildDanmakuMessages({ theater, castNames: theater.castIds.map(memberName), audience: audience.map((item) => ({ name: item.name, brief: item.personality || item.description })), userName, sceneLines })
    let items: PhoneDanmaku[] | null = null
    const fails: string[] = []
    try {
      for (let attempt = 0; attempt < 2 && !items?.length; attempt += 1) {   // 空回复 / 读不出 / 失败再试一次
        const channel = channels[Math.min(attempt, channels.length - 1)]
        const label = `${channel.name || '渠道'} · ${channel.modelName || '?'}`
        if (attempt && channels.length < 2) await new Promise((resolve) => window.setTimeout(resolve, 6_000))
        let output = ''
        try {
          const result = await completeChat({ api: channel, messages: messagesForModel, temperature: 0.9, topP, maxTokens: 2000 * (attempt ? 2 : 1), streaming: false, timeoutMs: 60_000, signal: new AbortController().signal, onDelta: (delta) => { output += delta } })
          items = parseDanmaku(output, audience)
          if (!items?.length) fails.push(`${label}：${danmakuFailReason({ output, finishReason: result.finishReason })}`)
        } catch (error) { fails.push(`${label}：${danmakuFailReason({ error })}`) }
      }
    } finally { pace.inFlight = false }
    const still = conversationsRef.current.find((item) => item.id === conversationId)
    if (readPhoneTheater(still?.phone?.theater)?.id !== theater.id || !danmakuEnabled(still?.phone)) return
    if (!items?.length) {
      console.warn('[weijing] 弹幕没请到：', fails.join(' / '))
      flashDanmakuNote(conversationId, '弹幕没连上', fails.join('\n'))
      return
    }
    showPhoneDanmaku(conversationId, items)
  }
  /** 申请贴到群里（群里正在聊就等空下来再贴，免得被这一轮盖掉）。 */
  const postPhoneApplies = (conversationId: string) => {
    if (phoneConversationBusy(conversationId)) return
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const ids = unpostedApplies(live?.phone?.holding)
    if (!live?.phone || !ids.length) return
    let id = nextMessageId(live.messages)
    const cards = ids.map((targetId) => ({ targetId, message: phoneKickApplyMessage(id++, { targetId, targetName: memberName(targetId), text: live.phone!.holding![targetId].apply!.text }) as Message }))
    patchPhoneConversation(conversationId, (item) => {
      const holding: PhoneHoldMap = { ...(item.phone!.holding || {}) }
      const add = cards.filter((card) => holding[card.targetId]?.apply && holding[card.targetId].apply!.msgId === undefined)
      add.forEach((card) => { holding[card.targetId] = { ...holding[card.targetId], apply: { ...holding[card.targetId].apply!, msgId: card.message.id } } })
      return add.length ? { ...item, messages: [...item.messages, ...add.map((card) => card.message)], phone: { ...item.phone!, holding } } : item
    })
  }
  /** 每 30 秒看一眼：该贴的申请贴上，该叫醒的一个一个叫（全局串行；群里正在回就跳过这次）。 */
  kickWakeLatest.current = () => {
    if (kickWakeRunningRef.current || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return
    const groups = conversationsRef.current.filter((item) => item.phone && !item.phone.dm && heldIds(item.phone.holding).length)
    if (!groups.length) return
    groups.forEach((item) => postPhoneApplies(item.id))
    const now = Date.now()
    const next = groups.flatMap((item) => phoneConversationBusy(item.id) ? [] : dueKickWakes(item.phone!.holding, now, PHONE_KICK_WAKE_MS).map((id) => ({ conversationId: item.id, id })))[0]
    if (!next) return
    kickWakeRunningRef.current = `${next.conversationId}:${next.id}`
    void wakeHeldMember(next.conversationId, next.id).finally(() => {
      kickWakeRunningRef.current = null
      window.setTimeout(() => kickWakeLatest.current(), 1500)   // 还有别人等着就接着叫下一个
    })
  }

  type PhoneTurnOptions = { mentionedIds?: string[]; quotedIds?: string[]; stopRevision?: number; continueWithoutUser?: boolean; order?: string[]; /** v416 她只发了 @：没有新气泡，被 @ 的人接着最近的聊天回她 */ summon?: boolean; everyone?: boolean; /** v453 小剧场刚开演：第一位演员先开场 */ theaterOpen?: boolean; /** v473 游戏指定的这次说话要求（替换默认的「接着聊」） */ nudge?: string }
  const runPhoneTurn = async (conversation: Conversation, baseMessages: Message[], options: PhoneTurnOptions = {}) => {
    const token = {}
    phoneTurnRunningRef.current.set(conversation.id, token)
    const stopAtStart = options.stopRevision ?? (conversationStopRevisions.current.get(conversation.id) || 0)
    try { return await runPhoneTurnInner(conversation, baseMessages, options) }
    catch (error) {
      // v503 这一轮中途抛错（以前只 setChatError，小手机里看不见 = 她那句悄悄没人回）：留一行可点重试的灰字再往外抛。
      const userTurn = !options.continueWithoutUser || Boolean(options.summon)
      if (userTurn && !options.order && (conversationStopRevisions.current.get(conversation.id) || 0) === stopAtStart) {
        const live = conversationsRef.current.find((item) => item.id === conversation.id)?.messages || baseMessages
        const notice: Message = { id: nextMessageId(live), role: 'assistant', text: phoneRoundFailText([], shortFailReason(error instanceof Error ? error.message : '回复失败')), phoneNotice: true, finishReason: 'request_failed', phoneRetry: true }
        setConversations((current) => current.map((item) => item.id === conversation.id ? { ...item, messages: [...item.messages, notice] } : item))
      }
      throw error
    }
    finally { if (phoneTurnRunningRef.current.get(conversation.id) === token) phoneTurnRunningRef.current.delete(conversation.id) }
  }
  const runPhoneTurnInner = async (conversation: Conversation, baseMessages: Message[], options: PhoneTurnOptions) => {
    const stopRevision = options.stopRevision ?? (conversationStopRevisions.current.get(conversation.id) || 0)
    const dm = Boolean(conversation.phone?.dm)
    const identity = identityFor(conversation)
    const participantIds = conversation.participantIds || []
    const participants = participantIds.map((id) => ({ id, name: characters.find((item) => item.id === id)?.name || '' }))
    // v418 禁言：每轮开头先把到期的收掉（留一行「…的禁言已到期」）；禁言中的人不进任何挑人（随时看最新的，轮到一半禁言的也算）。
    if (!dm) baseMessages = sweepPhoneMuteExpiry(conversation.id, baseMessages)
    const liveMutes = () => conversationsRef.current.find((item) => item.id === conversation.id)?.phone?.mutes
    // v419 轮到一半被移出群聊的也当不在（他的那条丢掉，跟禁言一样）。
    // v453 小剧场：不在戏里的人一律不开口（不算禁言：不提示、不出灰字）；随时看最新的（落幕后马上恢复）。
    const offStage = (id: string) => !dm && !theaterAllows(liveTheater(conversation.id), id)
    const mutedNow = (id: string) => !dm && (offStage(id) || isPhoneMuted(liveMutes(), id, Date.now()) || isPhoneHeld(conversationsRef.current.find((item) => item.id === conversation.id)?.phone?.holding, id))
    const present = participants.filter((item) => item.name && !phoneQuitRef.current.has(`${conversation.id}:${item.id}`) && !mutedNow(item.id))
    const summon = Boolean(options.summon && !dm && !options.order)
    const unanswered = options.continueWithoutUser || summon ? [] : phoneUnanswered(baseMessages)
    const turnText = unanswered.map((item) => item.text || '').filter(Boolean).join('\n')
    const atIds = (options.mentionedIds || []).filter((id) => !offStage(id))   // v453 @ 台下的人 = 没 @
    const mentionedIds = atIds.filter((id) => !mutedNow(id))
    const quotedIds = (options.quotedIds || []).filter((id) => !mutedNow(id))
    const everyone = !dm && !options.order && (Boolean(options.everyone) || mentionsEveryone(turnText))
    if (!dm && !options.order && !everyone && atIds.length && !mentionedIds.length) {
      // 只 @ 了禁言中的人：谁也不回，给她一句小提示。
      const names = atIds.map((id) => characters.find((item) => item.id === id)?.name).filter(Boolean).join('、')
      flashPhoneToast(`${names || 'TA'}禁言中`)
      setChatError('')
      return baseMessages
    }
    const order = options.order ? options.order.filter((id) => id === 'user' || !mutedNow(id)) : undefined
    const plan: PhoneTurnPlan = order ? { mode: 'mention', order, banter: false }
      : dm ? { mode: 'natural', order: participantIds.slice(0, 1), banter: false }
      : planPhoneGroupTurn({ speakers: present, mentionedIds, everyone, namedIds: findNamedParticipantIds(turnText, present), quotedIds, messages: baseMessages })
    const cap = order ? order.length : PHONE_GROUP_CEILING
    let speakerIds = [...plan.order]
    // v416：@ 了人就只有被 @ 的人回——插队券不能把他挤掉（以前 @ 一个人时插队的人会顶掉他）。
    if (!options.order && !dm && plan.mode !== 'mention') {
      const jump = takePriority(readShop(), participantIds.filter((id) => !mutedNow(id)), speakerIds)
      if (jump) { writeShop(jump.shop); speakerIds = jump.speakerIds.slice(0, Math.max(speakerIds.length, 1)) }
    }
    if (!speakerIds.length) {
      setChatError('')
      // v502 她说了话却一个能回的人都没有（都禁言 / 移出 / 不在戏里）：说一声，不再悄悄没反应。
      if (!dm && !options.continueWithoutUser && !options.order) flashPhoneToast('群里现在没人能回（都被禁言 / 移出 / 不在戏里）')
      return baseMessages
    }
    setChatError('')
    phoneWebNoteRef.current = null
    const webKey = options.continueWithoutUser ? null : localStorage.getItem(TAVILY_KEY_STORAGE)
    if (webKey && needsWebSearch(turnText)) {
      try {
        const earlierUserTexts = baseMessages.filter((item) => item.role === 'user' && !item.phoneNotice && !unanswered.includes(item)).slice(-8).map((item) => item.text || '')
        const note = await tavilySearch(webKey, buildSearchQuery(turnText, earlierUserTexts))
        if (note) phoneWebNoteRef.current = { conversationId: conversation.id, note, at: Date.now() }
      } catch (error) { setChatError(error instanceof Error ? `${error.message}，这轮先不联网回复` : '联网失败，这轮先不联网回复') }
    }
    let groupMessages = baseMessages
    let queue = speakerIds
    let index = 0
    let calls = 0
    let replies = 0
    let declines = 0
    let lastSpeakerId = ''
    const declined: string[] = []
    const spoken: Record<string, number> = {}
    const freePicks = new Map<string, boolean>()   // v417 接着聊挑出来的人 → 这次挂不挂「接别人的话」
    const relayNotes = new Map<string, string>()   // v492 接力裁判挑出来的人 → 本轮背景（为什么轮到他）
    const userNamedIds = [...new Set([...mentionedIds, ...quotedIds, ...findNamedParticipantIds(turnText, present)])]
    const freeFlow = !dm && !options.order
    const summonedBy = new Map<string, string>()
    // v502 没连上的不再让整轮悄悄停下：记下来换下一个人；连着几个都没连上才收；一个都没回出来时留一行可点重试的灰字。
    const userTurn = !options.continueWithoutUser || summon
    let failures = 0
    let failStreak = 0
    let failShown = false
    let lastFailReason = ''
    const failedNames: string[] = []
    // v503 她说了话却一个看得见的回复都没有的几种情况（都回 [不接话] / 只写了心声 / 全是重复嘱咐被拦）也算，最后一定留灰字；第一个没回出来就再换人试（最多 2 次）。
    let skips = 0
    let empties = 0
    let careDrops = 0
    let fallbackTries = 0
    // v503 模板式嘱咐：这一轮已经嘱咐过的话题 + 她是不是在吐槽模板 / 别催。
    const careUsed = dm ? new Set<string>() : careTopicsUsedSince(groupMessages, (text) => cleanPhoneOutput(sanitizeAssistantOutput(text)))
    const careStrict = !dm && !options.continueWithoutUser && isCareComplaint(turnText)
    while (calls < cap) {
      if ((conversationStopRevisions.current.get(conversation.id) || 0) !== stopRevision) break
      let speakerId = ''
      let free = false
      if (index < queue.length) { speakerId = queue[index]; index += 1 }
      else if (userTurn && freeFlow && replies === 0 && fallbackTries < 2 && !liveTheater(conversation.id) && present.some((item) => !declined.includes(item.id) && !queue.includes(item.id) && !phoneQuitRef.current.has(`${conversation.id}:${item.id}`) && !mutedNow(item.id))) {
        // v503 她说了话、排好的人没回出来（[不接话] / 空 / 没连上 / 全是重复嘱咐）：接力裁判看最后一条还是她就不会再挑人 → 以前就这样悄悄停了。换一个人，这次不许不接。
        const others = present.filter((item) => !declined.includes(item.id) && !queue.includes(item.id) && !phoneQuitRef.current.has(`${conversation.id}:${item.id}`) && !mutedNow(item.id))
        speakerId = planPhoneGroupTurn({ speakers: others, messages: groupMessages }).order[0] || others[0].id
        fallbackTries += 1
        queue = [...queue, speakerId]
        index = queue.length
      }
      else {
        // v417 没有排好的人了：像群里那样，看还有没有人想接（连着两个人不接 / 掷出来没人接 → 这轮结束）。
        if (!freeFlow || declines >= PHONE_GROUP_DECLINES_TO_END) break
        const stillHere = present.filter((item) => !phoneQuitRef.current.has(`${conversation.id}:${item.id}`) && !mutedNow(item.id))
        // v492 接力裁判（群设置里开关，默认开；小剧场里照旧用 v417 的挑法）：按上一条点名 / 问句 / 怼人 / 话题定下一个，纯规则、不多发请求。
        const livePhone = conversationsRef.current.find((item) => item.id === conversation.id)?.phone ?? conversation.phone
        const relaySettings = readRelaySettings(livePhone)
        if (relaySettings.enabled && !liveTheater(conversation.id)) {
          const verdict = judgeNextSpeaker({ speakers: stillHere, history: relayHistoryFrom(groupMessages, (text) => cleanPhoneOutput(sanitizeAssistantOutput(text))), userName: identity.name, userNames: readPhoneAlts(livePhone?.alts).map((alt) => alt.name), replies, max: relaySettings.max, userNamedIds, spoken, declinedIds: declined })
          if (!verdict.id) break
          speakerId = verdict.id
          freePicks.set(speakerId, verdict.style !== 'answer')
          relayNotes.set(speakerId, verdict.note)
        } else {
          const lastText = groupMessages[groupMessages.length - 1]?.role === 'assistant' ? groupMessages[groupMessages.length - 1]?.text || '' : ''
          const pick = pickNextPhoneSpeaker({ speakers: stillHere, messages: groupMessages, lastSpeakerId, replies, declinedIds: declined, lastNamedIds: lastText ? findNamedParticipantIds(cleanPhoneOutput(lastText), stillHere).filter((id) => id !== lastSpeakerId) : [], userNamedIds, spoken })
          if (!pick) break
          speakerId = pick.id
          relayNotes.delete(speakerId)
          freePicks.set(speakerId, pick.banter)
        }
        free = true
        queue = [...queue, speakerId]
        index = queue.length
      }
      const speaker = characters.find((item) => item.id === speakerId)
      if (!speaker || phoneQuitRef.current.has(`${conversation.id}:${speakerId}`)) { if (free && !declined.includes(speakerId)) declined.push(speakerId); continue }
      if (mutedNow(speakerId)) { if (!declined.includes(speakerId)) declined.push(speakerId); continue }   // v418 排着队的时候被禁言了
      if (calls > 0) {
        // 不同的人之间停一小会儿，像在打字；她又发 / 停止 → 这一下之后就不再请。
        await new Promise((resolve) => window.setTimeout(resolve, phoneReplyGap()))
        if ((conversationStopRevisions.current.get(conversation.id) || 0) !== stopRevision) break
      }
      calls += 1
      const caller = free ? undefined : summonedBy.get(speakerId)
      summonedBy.delete(speakerId)
      const allowSkip = freeFlow && !caller && free
      const banter = freeFlow && !caller && free && Boolean(freePicks.get(speakerId))
      const summoned = summon && !caller && !free && (plan.mode === 'mention')
      const stageNow = dm ? null : liveTheater(conversation.id)
      const inTheater = Boolean(stageNow)
      // v461 小剧场里她 @ 了演员：被 @ 的先接她这段（仍是小说番外写法，不用「接着聊天回她」那句）；中途上场还没开过口的先入场。
      const calledInTheater = inTheater && !free && !caller && atIds.includes(speakerId)
      const extra = caller ? `${caller}刚在群里 @ 了你，先回他那条。` : inTheater ? phoneTheaterNudge({ userName: identity.name, open: Boolean(options.theaterOpen) && calls === 1, allowSkip, called: calledInTheater, joined: theaterJustJoined(stageNow, speakerId, groupMessages) }) : summoned ? phoneSummonNudge(identity.name) : phoneTurnNudge({ userName: dm ? identity.name : lastUserAuthor(unanswered.length ? unanswered : groupMessages.slice(-12), identity.name, conversation.phone), allowSkip, banter, relay: free && !caller ? relayNotes.get(speakerId) : undefined })
      // v493「让 TA 知道我查过」：她开着开关翻过 TA 的手机 → TA 在私聊里回她的这一条，本轮背景（请求尾巴，不进开头 system、不存）带一句。
      const peekNote = dm && !options.continueWithoutUser && !options.nudge ? phonePeekAwareNote(readPeekStore(), speakerId, identity.name, Date.now()) : ''
      const baseNudge = options.nudge && !caller ? options.nudge : options.continueWithoutUser && extra && !caller && !inTheater ? `${phoneDeliveryInstruction(speaker.name, identity.name, dm, true)}\n${extra}` : extra
      const careNote = !dm && !inTheater ? phoneCareNudge({ userName: identity.name, used: careUsed, strict: careStrict }) : ''
      const nudge = [baseNudge, peekNote, careNote].filter(Boolean).join('\n')
      phoneSkipRef.current = null
      phoneAdminRef.current = null
      phoneMuteDroppedRef.current = null
      // v418 这一轮中间她禁言 / 解除 / 到期的那行灰字：接进这一轮手里的记录，下一位开口时才不会被盖掉。
      groupMessages = carryPhoneRecalls(groupMessages, conversationsRef.current.find((item) => item.id === conversation.id)?.messages)   // v452 她刚撤回的那条
      groupMessages = mergeMuteLines(groupMessages, conversationsRef.current.find((item) => item.id === conversation.id)?.messages)
      const speakerChannel = conversationApiFor(conversation, speakerId, api)
      const visionKey = peekChannelKey(speakerChannel)
      // v502 她这串里有图 / 粘贴的表情（静图会发给模型看）：已知不收图的渠道直接只给文字；不知道的先发图，报不收图再去掉图重发一次。
      const imageTurn = !options.continueWithoutUser && !summoned && currentImageTurn(groupMessages).some((at) => Boolean(groupMessages[at]?.images?.length))
      const requestExtras: AssistantRequestOptions = {
        ...(options.continueWithoutUser || summoned ? { continueWithoutUser: true } : {}),
        explicitlyMentioned: (!free && plan.mode === 'mention') || (!free && mentionedIds.includes(speakerId)) || (!free && quotedIds.includes(speakerId)) || Boolean(caller),
        ...(nudge ? { phoneNudge: nudge } : {}),
        ...(userTurn && !free && !caller && replies === 0 && !inTheater && !options.order ? { mustReply: true } : {}),
      }
      const failOf = () => { const fail = phoneFailRef.current; return fail && fail.conversationId === conversation.id && fail.speakerId === speakerId ? fail : null }
      phoneFailRef.current = null
      let next = await generateAssistant(conversation, groupMessages, speaker, speakerChannel, { ...requestExtras, ...(imageTurn && noVisionChannelsRef.current.has(visionKey) ? { noLiveImages: true } : {}) })
      let failed = failOf()
      if (failed && imageTurn && !noVisionChannelsRef.current.has(visionKey) && worthRetryWithoutImages(failed.reason) && (conversationStopRevisions.current.get(conversation.id) || 0) === stopRevision) {
        noVisionChannelsRef.current.add(visionKey)
        const dropId = next.length > groupMessages.length ? next[next.length - 1].id : null
        if (dropId !== null) setConversations((current) => current.map((item) => item.id === conversation.id ? { ...item, messages: item.messages.filter((entry) => entry.id !== dropId) } : item))
        phoneFailRef.current = null
        next = await generateAssistant(conversation, groupMessages, speaker, speakerChannel, { ...requestExtras, noLiveImages: true })
        failed = failOf()
        if (failed && !looksLikeImageReject(failed.reason)) noVisionChannelsRef.current.delete(visionKey)   // 去掉图也不行：不是图的问题
      }
      if ((conversationStopRevisions.current.get(conversation.id) || 0) !== stopRevision) break
      if (phoneMuteDroppedRef.current === conversation.id) {   // v418 回到一半被禁言：这条丢了，接着看别人
        phoneMuteDroppedRef.current = null
        if (!declined.includes(speakerId)) declined.push(speakerId)
        continue
      }
      if (failed && next[next.length - 1]?.finishReason !== 'connection_interrupted') {
        failures += 1
        failStreak += 1
        lastFailReason = failed.reason
        failedNames.push(speaker.name)
        if (next.length > groupMessages.length) { groupMessages = next; failShown = true }   // 那行「没连上 · 点一下重试」已经在群里
        if (!declined.includes(speakerId)) declined.push(speakerId)
        if (failed.reason === '上一条还没收完' || failStreak >= (everyone ? 4 : 2)) break
        continue
      }
      if (next.length === groupMessages.length) {
        if (phoneSkipRef.current === conversation.id) {   // [不接话]：这轮不出声，不留气泡
          skips += 1
          declines += 1
          if (!declined.includes(speakerId)) declined.push(speakerId)
          continue
        }
        break   // 没发出去（渠道没配好等）：后面的人不再请
      }
      if (!dm && !inTheater && next[next.length - 1]?.role === 'assistant' && !next[next.length - 1]?.phoneNotice) {
        // v503 模板式嘱咐：一条里最多一句；前面有人嘱咐过 / 她在吐槽模板 → 嘱咐句全去掉。去完一句不剩 → 这条不留，当没接话，换下一个人。
        const reply = next[next.length - 1]
        const care = dedupePhoneCare(reply.text || '', { used: careUsed, strict: careStrict })
        if (care.dropped.length) {
          careDrops += care.dropped.length
          if (care.emptied) {
            setConversations((current) => current.map((item) => item.id === conversation.id ? { ...item, messages: item.messages.filter((entry) => entry.id !== reply.id) } : item))
            declines += 1
            if (!declined.includes(speakerId)) declined.push(speakerId)
            continue
          }
          const trimmed = { ...reply, text: care.text }
          next = [...next.slice(0, -1), trimmed]
          setConversations((current) => current.map((item) => item.id === conversation.id ? { ...item, messages: item.messages.map((entry) => entry.id === reply.id ? { ...entry, text: care.text } : entry) } : item))
        }
        care.topics.forEach((topic) => careUsed.add(topic))
      }
      if (next[next.length - 1]?.role === 'assistant' && !next[next.length - 1]?.phoneNotice && !cleanPhoneOutput(sanitizeAssistantOutput(next[next.length - 1]?.text || '')).trim() && !['request_failed', 'connection_interrupted'].includes(next[next.length - 1]?.finishReason || '')) {
        // v503 回了却一个字都看不见（只有心声 / 表情回应 / 格式）：不算有人接，换下一个人；最后还没人接就留灰字。
        empties += 1
        const blankId = next[next.length - 1].id   // 看不见的这条拿掉，不然点灰字重试时会当成「已经有人回过」
        setConversations((current) => current.map((item) => item.id === conversation.id ? { ...item, messages: item.messages.filter((entry) => entry.id !== blankId) } : item))
        declines += 1
        if (!declined.includes(speakerId)) declined.push(speakerId)
        continue
      }
      groupMessages = next
      if (['request_failed', 'connection_interrupted'].includes(next[next.length - 1]?.finishReason || '')) break
      failStreak = 0
      if (peekNote) writePeekStore(clearPeekPending(readPeekStore(), speakerId))   // v493 这句已经带出去了，下次不再带
      replies += 1
      if (!dm && liveTheater(conversation.id)) notePhoneTheaterReplies(conversation.id, 1, groupMessages)   // v459 每段戏后就试一次弹幕（不等这一轮结束、不等它）
      declines = 0
      declined.length = 0
      lastSpeakerId = speakerId
      spoken[speakerId] = (spoken[speakerId] || 0) + 1
      if (phoneAdminRef.current) groupMessages = runPhoneAdminAction(conversation.id, groupMessages)
      if (phoneKickRef.current && liveTheater(conversation.id)) phoneKickRef.current = null   // v453 戏里不发起踢人投票
      if (phoneKickRef.current) groupMessages = await runPhoneKickVote(conversation, groupMessages, stopRevision)
      if (freeFlow && calls < cap) {
        const summonedIds = findAtMentionIds(next[next.length - 1]?.text || '', participants, speakerId).filter((id) => !mutedNow(id))
        const result = queueSummons(queue, index - 1, summonedIds, cap - calls)
        summonedIds.slice(0, result.used).forEach((id) => summonedBy.set(id, speaker.name))
        queue = result.queue
      }
    }
    if (phoneStoryNoteRef.current?.conversationId === conversation.id) phoneStoryNoteRef.current = null
    if (phoneTurnNeedsRetryNotice({ userTurn, ordered: Boolean(options.order), stopped: (conversationStopRevisions.current.get(conversation.id) || 0) !== stopRevision, replies, failShown })) {
      // v502 一个都没回出来、群里也没有「没连上」那行（这个群关了提示 / 私聊）：留一行可点重试的灰字，不再悄悄没反应。
      // v503 不只是报错：都回 [不接话]、只写了心声、全是重复嘱咐被拦、没发出去，也一样留（她说任何一句，要么有人回，要么有这行）。
      const live = conversationsRef.current.find((item) => item.id === conversation.id)?.messages || groupMessages
      const notice: Message = { id: nextMessageId([...live, ...groupMessages]), role: 'assistant', text: phoneRoundFailText(failures > 0 ? failedNames : [], phoneSilentReason({ failures, lastFailReason, empties, careDrops, skips }, shortFailReason)), phoneNotice: true, finishReason: 'request_failed', phoneRetry: true }
      groupMessages = [...groupMessages, notice]
      setConversations((current) => current.map((item) => item.id === conversation.id ? { ...item, messages: [...item.messages, notice] } : item))
    }
    if (!dm) groupMessages = mergeMuteLines(groupMessages, conversationsRef.current.find((item) => item.id === conversation.id)?.messages)
    groupMessages = carryPhoneRecalls(groupMessages, conversationsRef.current.find((item) => item.id === conversation.id)?.messages)   // v452 别把撤回的原文写进记忆总结
    if (!options.continueWithoutUser) {
      const memoryCharacter = characters.find((item) => item.id === participantIds[0]) || activeCharacter
      const groupMemoryConfig = memoryConfigFor(memoryCharacter.id)
      const summarizedCount = Math.min(conversation.memorySummarizedCount || 0, groupMessages.length)
      if (groupMemoryConfig.autoEvery > 0 && groupMessages.length - summarizedCount >= groupMemoryConfig.autoEvery && groupMemoryConfig.api.apiKey) void summarizeMemory(groupMessages, conversation, memoryCharacter)
    }
    return groupMessages
  }

  /** 小手机：用户不说话，让群里的角色自己聊几句（同一套规则：接着聊到没人接为止，隐藏上限 PHONE_GROUP_CEILING 次）。 */
  const phoneChatterRound = async (conversation: Conversation) => {
    await runPhoneTurn(conversation, conversation.messages, { continueWithoutUser: true })
  }

  /** v414 连发（顾祁砚 1.0.121）：她发完一条先不叫人，停手 3 秒（从第一条起最多 15 秒）再把这一串一起交给 runPhoneTurn。 */
  const firePhoneBurst = async () => {
    const burst = phoneBurstRef.current
    if (burst.timer) window.clearTimeout(burst.timer)
    const { convId, mentioned, quoted, everyone, summon, waitSince } = burst
    phoneBurstRef.current = { timer: null, convId: '', firstAt: 0, mentioned: [], quoted: [] }
    if (!convId) return
    const conversation = conversationsRef.current.find((item) => item.id === convId)
    if (!conversation?.phone) return
    if (generationControllers.current.has(convId) || phoneTurnRunningRef.current.has(convId)) {   // 还有人在回：稍后再看
      const since = waitSince || Date.now()
      if (Date.now() - since < PHONE_BURST_STUCK_MS) {
        phoneBurstRef.current = { timer: window.setTimeout(() => { void firePhoneBurstRef.current() }, 800), convId, firstAt: Date.now(), mentioned, quoted, everyone, summon, waitSince: since }
        return
      }
      abortConversation(convId)   // v502 上一轮卡住太久（约 25 秒还没收完）：强行收掉，回她这一串，不再一直干等
      phoneTurnRunningRef.current.delete(convId)
    }
    // v416：她只发了 @（没有气泡）→ 没有「还没人回的那串」也照样把被 @ 的人叫出来（v414 在这里直接 return，@ 就丢了）。
    const unanswered = phoneUnanswered(conversation.messages).length > 0
    const summonOnly = !unanswered && Boolean(summon) && (mentioned.length > 0 || Boolean(everyone))
    if (!unanswered && !summonOnly) return
    try { await runPhoneTurn(conversation, conversation.messages, { mentionedIds: mentioned, quotedIds: quoted, everyone, ...(summonOnly ? { summon: true } : {}) }) }
    catch (error) { setChatError(error instanceof Error ? error.message : '回复失败') }
  }
  firePhoneBurstRef.current = firePhoneBurst
  const armPhoneBurst = (conversationId: string, mentionedIds: string[] = [], quotedIds: string[] = [], everyone = false, summon = false) => {
    const burst = phoneBurstRef.current
    if (burst.timer && burst.convId !== conversationId) void firePhoneBurstRef.current()   // 别的聊天里等着的那串先回
    const current = phoneBurstRef.current
    const now = Date.now()
    const fresh = !current.timer || current.convId !== conversationId
    if (current.timer) window.clearTimeout(current.timer)
    const firstAt = fresh ? now : current.firstAt
    phoneBurstRef.current = {
      timer: window.setTimeout(() => { void firePhoneBurstRef.current() }, phoneBurstWait(firstAt, now)),
      convId: conversationId,
      firstAt,
      mentioned: [...new Set([...(fresh ? [] : current.mentioned), ...mentionedIds])],
      quoted: [...new Set([...(fresh ? [] : current.quoted), ...quotedIds])],
      everyone: Boolean((!fresh && current.everyone) || everyone),
      summon: Boolean((!fresh && current.summon) || summon),
    }
  }
  /** 她还在打字：再等等（只在已经有一串在等时）。 */
  const touchPhoneBurst = () => { const burst = phoneBurstRef.current; if (burst.timer) armPhoneBurst(burst.convId) }
  // 她离开这个聊天（回列表 / 换聊天 / 去别的页）：等着的那一串马上回。
  useEffect(() => {
    const burst = phoneBurstRef.current
    if (burst.timer && (page !== 'chat' || activeConversationId !== burst.convId)) void firePhoneBurstRef.current()
  }, [page, activeConversationId])

  /** 深夜私聊：23 点到 1 点之间每分钟约 1/40 的机会，一晚最多一次，挑一个群友来问“睡了吗”。 */
  const runLateNightDm = async (now: number, daytime = false) => {
    const night = lateNightKey(now)
    let dayState: DayDmState | null = null
    if (daytime) {
      try { dayState = JSON.parse(localStorage.getItem(DAY_DM_KEY) || 'null') } catch { dayState = null }
      if (!canDayDm(dayState, now) || Math.random() > 1 / 90 || phoneLock || !isApiChannelComplete(api)) return false
    } else if (!night || localStorage.getItem(LATE_NIGHT_KEY) === night || Math.random() > 1 / 40 || phoneLock || !isApiChannelComplete(api)) return false
    const memberIds = [...new Set(conversations.filter((item) => item.phone && !item.phone.dm).flatMap((item) => (item.participantIds || []).filter((id) => !phoneQuitRef.current.has(`${item.id}:${id}`))))]
    const pool = memberIds.map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))
    if (!pool.length) return false
    try { if (daytime) localStorage.setItem(DAY_DM_KEY, JSON.stringify(nextDayDmState(dayState, now))); else localStorage.setItem(LATE_NIGHT_KEY, night) } catch { /* ignore */ }
    const speaker = pool[Math.floor(Math.random() * pool.length)]
    return runPhoneDmFrom(speaker.id, now, daytime ? 'day' : 'night')
  }

  /** 让某个角色主动私聊她：nudge 为 'day' / 'night' 或一段自定义提示。 */
  const runPhoneDmFrom = async (speakerId: string, now: number, nudge: string) => {
    const speaker = characters.find((item) => item.id === speakerId)
    if (!speaker || !isApiChannelComplete(api)) return false
    const daytime = nudge === 'day'
    let dm = conversations.filter((item) => item.phone?.dm && item.participantIds?.[0] === speaker.id).sort((a, b) => b.updatedAt - a.updatedAt)[0]
    if (!dm) {
      const binding = conversations.map((item) => item.phone && !item.phone.dm ? item.phone.bindings[speaker.id] : undefined).find(Boolean)
      dm = {
        id: `group-phone-dm-${now}-${Math.random().toString(36).slice(2, 8)}`,
        kind: 'group', characterId: speaker.id, participantIds: [speaker.id],
        participantApiIds: { [speaker.id]: api.id }, participantModelNames: { [speaker.id]: api.modelName },
        title: speaker.name, messages: [], createdAt: now, updatedAt: now,
        phone: { bindings: binding ? { [speaker.id]: binding } : {}, dm: true, readId: now - 1 },
        theaterWorldBackground: buildPhoneGroupBackground([speaker]),
      }
      const created = dm
      setConversations((current) => [...current, created])
    }
    if (generatingIds.includes(dm.id)) return false
    const identity = identityFor(dm)
    await generateAssistant(dm, dm.messages, speaker, conversationApiFor(dm, speaker.id, api), { continueWithoutUser: true, phoneNudge: nudge !== 'day' && nudge !== 'night' ? nudge : daytime ? `现在是白天，${identity.name}没在私聊里找你，你主动私聊她。这次的由头：${dayDmReason()}。用「${speaker.name}」自己的语气，1—3 条短消息，像真人随手发的微信。不要催她吃饭、喝水、睡觉，也不要提金币。` : `现在快半夜了，${identity.name}还没在私聊里说话。你突然想私聊她，用「${speaker.name}」自己的语气问一句“睡了吗”或类似的话，可以带上为什么这么晚还惦记她（看到群里/论坛的什么、自己也没睡、担心她又熬夜）。1—3 条短消息。` })
    return true
  }

  const runPhoneAuto = async () => {
    if (phoneAutoRunning.current || document.hidden) return
    const settings = readPhoneAuto()
    const now = Date.now()
    if (settings.lateNight !== false && lateNightKey(now)) {
      phoneAutoRunning.current = true
      try { await runLateNightDm(now) } catch { /* 下一晚再来 */ } finally { phoneAutoRunning.current = false }
    } else if (settings.dayDm !== false) {
      phoneAutoRunning.current = true
      try { await runLateNightDm(now, true) } catch { /* 下次再来 */ } finally { phoneAutoRunning.current = false }
    }
    let at = dueRunAt(settings, now)
    if (at === null) return
    if (settings.quietNight && isQuietHour(now)) return
    if (settings.quietNight && isQuietHour(at)) at = now
    phoneAutoRunning.current = true
    writePhoneAuto({ ...settings, lastRun: now })
    const problems: string[] = []
    try {
      if (settings.forum && isApiChannelComplete(api)) {
        try {
          let current = forumThreadsRef.current
          if (!current.length) {
            const [stored, moments] = await Promise.all([durableGet<ForumThread[]>('weijing.forum'), durableGet<Moment[]>('weijing.moments')])
            current = stored || (moments?.length ? threadsFromMoments(moments) : [])
          }
          const threads = await forumAutoTick({ threads: current, characters, conversations, api, userName: phoneIdentity.name, at })
          forumThreadsRef.current = threads
          await durableSet('weijing.forum', threads.slice(0, 300))
          window.dispatchEvent(new CustomEvent(FORUM_UPDATED_EVENT, { detail: threads }))
        } catch (cause) {
          problems.push(`论坛：${cause instanceof Error ? cause.message : '失败'}`)
        }
      }
      if (settings.groups && !phoneLock) {
        const group = pickAutoGroup(conversations)
        if (group && !generatingIds.includes(group.id) && !readPhoneTheater(group.phone?.theater)) {   // v453 小剧场在演：不自动叫人聊（等她接戏）
          try { await phoneChatterRound(group) } catch (cause) { problems.push(`群聊：${cause instanceof Error ? cause.message : '失败'}`) }
        }
      }
    } finally {
      phoneAutoRunning.current = false
      const stamp = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
      setPhoneAutoStatus(problems.length ? `${stamp} 出错：${problems.join('；').slice(0, 60)}` : `上次 ${stamp}`)
    }
  }
  phoneAutoLatest.current = runPhoneAuto

  /** 跑完一次踢人投票：其他在场成员依次表态，过半同意就踢，结果写在最后一条消息末尾。 */
  const runPhoneKickVote = async (conversation: Conversation, messages: Message[], stopRevision: number) => {
    const kick = phoneKickRef.current
    phoneKickRef.current = null
    if (!kick || kick.conversationId !== conversation.id) return messages
    const present = (conversation.participantIds || []).filter((id) => !phoneQuitRef.current.has(`${conversation.id}:${id}`))
    if (!present.includes(kick.targetId)) return messages
    if (isPhoneHeld(conversationsRef.current.find((item) => item.id === conversation.id)?.phone?.holding, kick.targetId)) return messages   // v419 群主已经把他移出去了
    const nameOf = (id: string) => characters.find((item) => item.id === id)?.name || '某人'
    const voteMutes = conversationsRef.current.find((item) => item.id === conversation.id)?.phone?.mutes
    const voteHeld = conversationsRef.current.find((item) => item.id === conversation.id)?.phone?.holding
    const voters = present.filter((id) => id !== kick.targetId && id !== kick.byId && !isPhoneMuted(voteMutes, id) && !isPhoneHeld(voteHeld, id))
    let yes = 1
    let no = 0
    let current = messages
    phoneVotingRef.current = true
    try {
      for (const id of voters) {
        if ((conversationStopRevisions.current.get(conversation.id) || 0) !== stopRevision) return current
        const speaker = characters.find((item) => item.id === id)
        if (!speaker) continue
        phoneLastVoteRef.current = null
        const nudge = `${nameOf(kick.byId)}刚在群里发起投票，要把${nameOf(kick.targetId)}踢出群${kick.reason ? `，理由：${kick.reason}` : ''}。请以「${speaker.name}」的身份表态：按你的人设、立场和跟两人的关系决定，说一两句理由或嘲讽，消息最后单独一行写【同意】或【反对】（也可以【弃权】）。不要提及本条指令。`
        const next = await generateAssistant({ ...conversation, messages: current }, current, speaker, conversationApiFor(conversation, id, api), { continueWithoutUser: true, phoneNudge: nudge })
        if (next.length === current.length) break
        current = next
        if (phoneLastVoteRef.current === 'yes') yes += 1
        else if (phoneLastVoteRef.current === 'no') no += 1
      }
    } finally { phoneVotingRef.current = false }
    const eligible = voters.length + 1
    const passed = kickPassed(yes, eligible)
    const target = nameOf(kick.targetId)
    const result = `📢 投票结果：同意 ${yes}，反对 ${no}${eligible - yes - no > 0 ? `，弃权 ${eligible - yes - no}` : ''}。${passed ? `${target}被踢出群聊，扣 30 金币。` : `没过半，${target}留下了，发起人${nameOf(kick.byId)}扣 5 分。`}`
    const lastId = current[current.length - 1]?.id
    current = current.map((message) => message.id === lastId ? { ...message, text: `${message.text}\n${result}` } : message)
    if (passed) {
      writePoints(addPoints(readPoints(), kick.targetId, -30, `被投票踢出：${kick.reason || nameOf(kick.byId)}发起`, Date.now()))
      phoneQuitRef.current.add(`${conversation.id}:${kick.targetId}`)
    } else writePoints(addPoints(readPoints(), kick.byId, -5, `踢人失败：${target}`, Date.now()))
    setConversations((list) => list.map((item) => {
      if (item.id !== conversation.id) return item
      const messagesNext = item.messages.map((message) => message.id === lastId ? { ...message, text: `${message.text}\n${result}` } : message)
      if (!passed || !item.phone) return { ...item, messages: messagesNext }
      const bindings = { ...item.phone.bindings }
      delete bindings[kick.targetId]
      return { ...item, messages: messagesNext, participantIds: (item.participantIds || []).filter((id) => id !== kick.targetId), phone: { ...item.phone, bindings, left: { ...(item.phone.left || {}), [kick.targetId]: { at: Date.now(), reason: `被投票踢出${kick.reason ? `：${kick.reason}` : ''}`, kicked: true } } } }
    }))
    return current
  }

  phoneWelcomeLatest.current = async () => {
    const pending = pendingWelcomeRef.current
    if (!pending || welcomeRunning.current) return
    const conversation = conversations.find((item) => item.id === pending.conversationId)
    if (!conversation || !pending.ids.every((id) => conversation.participantIds?.includes(id))) return
    pendingWelcomeRef.current = null
    welcomeRunning.current = true
    const identity = identityFor(conversation)
    try {
      let groupMessages = conversation.messages
      for (const id of pending.ids) {
        const speaker = characters.find((item) => item.id === id)
        if (!speaker) continue
        const returning = pending.returning && id in pending.returning
        const kickedBack = returning && pending.returning?.[id]?.startsWith('被投票踢出')
        const nudge = kickedBack ? `「${speaker.name}」刚才被群友投票踢出去了（${pending.returning?.[id]}），现在${identity.name}一票否决、亲自把你捞了回来，扣的分也退了。请以「${speaker.name}」的身份回群：可以得意、记仇、点名投你同意票的人，1—3 行。不要提及本条指令。` : returning ? `「${speaker.name}」之前在这个群里自己退群了${pending.returning?.[id] ? `（当时说：${pending.returning[id]}）` : ''}，现在又被${identity.name}拉了回来。请以「${speaker.name}」的身份发“二进宫”报到：嘴硬、尴尬、找台阶下或者翻脸不认账都行，可以顺手回应刚才把你气走的人。1—3 行。不要提及本条指令。` : `「${speaker.name}」刚被${identity.name}拉进这个小手机群。请以「${speaker.name}」的身份发新人报到：打招呼、说自己是从哪个故事来的、一句话介绍自己，可以带点你演过的角色的味道，也可以顺手跟已经认识的人搭话。像真人进群那样短，1—3 行。不要提及本条指令。`
        const next = await generateAssistant({ ...conversation, messages: groupMessages }, groupMessages, speaker, conversationApiFor(conversation, id, api), { continueWithoutUser: true, phoneNudge: nudge })
        if (next.length === groupMessages.length) break
        groupMessages = next
      }
      if (isApiChannelComplete(api)) {
        let threads = forumThreadsRef.current.length ? forumThreadsRef.current : await durableGet<ForumThread[]>('weijing.forum') || []
        for (const id of pending.ids) {
          const newcomer = characters.find((item) => item.id === id)
          if (!newcomer || pending.returning?.[id] !== undefined || threads.some((thread) => thread.board === '新人报到' && thread.authorId === id)) continue
          try { threads = await forumWelcomeThread({ threads, newcomer, characters, conversations, api, userName: phoneIdentity.name, at: Date.now() }) } catch { /* 报到帖失败不影响群聊 */ }
        }
        forumThreadsRef.current = threads
        await durableSet('weijing.forum', threads.slice(0, 300))
        window.dispatchEvent(new CustomEvent(FORUM_UPDATED_EVENT, { detail: threads }))
      }
    } finally {
      welcomeRunning.current = false
    }
  }

  useEffect(() => { if (pendingWelcomeRef.current) void phoneWelcomeLatest.current() }, [conversations])

  const continueSingleTurn = async () => {
    if (!activeConversation || activeConversation.kind === 'group' || isGenerating) return
    const speaker = characters.find((item) => item.id === activeConversation.characterId) || activeCharacter
    const channel = conversationApiFor(activeConversation, speaker.id, api)
    await generateAssistant(activeConversation, messages, speaker, channel, { continueWithoutUser: true })
  }

  /**
   * v201：幕后手记独立私聊。她回了某篇手记就马上用这个角色在长剧情里的渠道和模型单独请求一次，
   * 他的回复接在同一篇下面。只读这本剧本的记忆和主线尾巴，不改正文、不进主线历史。
   */
  const runBackstageChat = async (conversationId: string, noteId: string, bookOverride?: NonNullable<Conversation['backstageNotebook']>) => {
    if (backstageChatRunsRef.current.has(noteId)) return
    const conversation = conversations.find((item) => item.id === conversationId)
    const book = bookOverride || conversation?.backstageNotebook
    const note = book?.notes.find((item) => item.id === noteId)
    if (!conversation || !book || !note || !backstageNoteAwaitsCharacter(note)) return
    const speaker = characters.find((item) => item.id === note.characterId)
    const setError = (message: string) => setBackstageChatErrors((current) => message ? { ...current, [noteId]: message } : (() => { const { [noteId]: _gone, ...rest } = current; void _gone; return rest })())
    if (!speaker) { setError('这个角色已经不在角色库里了，没法回你。'); return }
    const channel = conversationApiFor(conversation, speaker.id, api)
    if (!isApiChannelComplete(channel)) { setError(`请先为 ${speaker.name} 配置完整的 API 渠道。`); return }
    const identity = identityFor(conversation)
    const hasValidContextSummary = Boolean(conversation.contextSummary && (conversation.contextSummaryRevision || 0) === (conversation.historyRevision || 0))
    const storyTail = conversation.messages.filter((message) => message.role === 'user' || message.role === 'assistant').slice(-14).flatMap((message) => {
      const text = cleanPhoneOutput(sanitizeAssistantOutput(extractBackstageNote(message.text || '').text)).replace(/\s+/g, ' ').trim()
      if (!text) return []
      const who = message.role === 'user' ? phoneAuthorName(message, identity.name, conversation.phone) : messageCharacterName(message, conversation)
      return [`${who}：${text}`]
    })
    const messagesForModel = buildBackstageChatMessages({
      book,
      noteId,
      speakerName: speaker.name,
      userName: phoneIdentity.name,
      heroineName: identity.name !== phoneIdentity.name ? identity.name : '',
      card: { description: speaker.description, personality: speaker.personality, scenario: speaker.scenario, tagline: speaker.tagline },
      contextSummary: hasValidContextSummary ? conversation.contextSummary : '',
      memories: (memoriesForConversation(memoryEntries, conversation.id, speaker.id, conversation.historyRevision || 0) as MemoryEntry[]).filter((entry) => entry.content?.trim()).sort((left, right) => Number(Boolean(right.pinned)) - Number(Boolean(left.pinned))).map((entry) => `${entry.pinned ? '★' : ''}${entry.title ? `${entry.title}：` : ''}${entry.content}`),
      characterMemories: memoriesForConversationCharacter(conversation, speaker).filter((entry) => entry.enabled !== false && entry.content?.trim()).map((entry) => `${entry.title ? `${entry.title}：` : ''}${entry.content}`),
      storyTail,
      // v206：同一角色的人格窗口（另一扇窗）。只在那个人格已加入、没被移出时带上；本人那张卡优先，其次同名卡。
      personaWindow: isPersonaStoreHydrated() ? personaWindowForBackstage(getPersonaState(), [speaker.id, ...characterAliasIds(speaker, characters).filter((id) => id !== speaker.id)], phoneIdentity.name) : undefined,
      // v365：小手机戏外日常里属于他的记忆（打通三处；窗口记忆已在上面，幕后手记是当前上下文）。
      channelDigest: channelDigestFor(speaker.id, ['backstage', 'persona-window']),
      ...backstageCastFor(conversation, speaker.id),
    })
    if (!messagesForModel.length) return
    const echoContext = { noteText: note.text, userReplies: (note.replies || []).filter((item) => backstageReplyFrom(item) === 'user').map((item) => item.text) }
    backstageChatRunsRef.current.add(noteId)
    setError('')
    setBackstageTyping((current) => ({ ...current, [noteId]: '' }))
    let output = ''
    try {
      await completeChat({
        api: channel,
        messages: messagesForModel,
        temperature,
        topP,
        maxTokens: Math.min(maxTokens, 4000),
        streaming,
        timeoutMs: 150_000,
        signal: new AbortController().signal,
        onDelta: (delta) => {
          output += delta
          const preview = cleanBackstageChatReply(stripBackstageForStreaming(output), speaker.name, echoContext)
          setBackstageTyping((current) => noteId in current ? { ...current, [noteId]: preview } : current)
        },
      })
      const reply = cleanBackstageChatReply(output, speaker.name, echoContext)
      if (!reply) throw new Error('模型没有回出能显示的内容')
      setConversations((current) => current.map((item) => item.id === conversationId && item.backstageNotebook ? { ...item, backstageNotebook: appendBackstageCharacterReply(item.backstageNotebook, noteId, reply, Date.now()) } : item))
    } catch (error) {
      setError(`${speaker.name}没回成：${error instanceof Error ? error.message : '请求失败'}`)
    } finally {
      backstageChatRunsRef.current.delete(noteId)
      setBackstageTyping((current) => { const { [noteId]: _done, ...rest } = current; void _done; return rest })
    }
  }

  /** v196：幕后手记回复附图，复用主聊天的压缩（prepareChatImage），每条回复最多 6 张。 */
  const addBackstageImages = async (noteId: string, files: File[]) => {
    if (!noteId || !files.length) return
    const room = Math.max(0, BACKSTAGE_REPLY_IMAGE_LIMIT - (backstageImages[noteId] || []).length)
    const list = files.filter((file) => !file.type || file.type.startsWith('image/')).slice(0, room)
    if (!list.length) { window.alert(room ? '只能添加图片。' : `每条回复最多 ${BACKSTAGE_REPLY_IMAGE_LIMIT} 张图。`); return }
    setBackstageImageBusy(true)
    try {
      const prepared: string[] = []
      for (const file of list) prepared.push((await prepareChatImage(file)).dataUrl)
      setBackstageImages((current) => ({ ...current, [noteId]: [...(current[noteId] || []), ...prepared].slice(0, BACKSTAGE_REPLY_IMAGE_LIMIT) }))
      if (files.length > list.length) window.alert(`每条回复最多 ${BACKSTAGE_REPLY_IMAGE_LIMIT} 张图，多出来的没有加进去。`)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : '图片处理失败，换一张试试。')
    } finally { setBackstageImageBusy(false) }
  }

  const addChatImages = async (files: FileList | File[] | null) => {
    const list = Array.from(files || []).slice(0, Math.max(0, CHAT_IMAGE_LIMIT - pendingImages.length))
    if (!list.length) { if (files?.length) setChatError(`一次最多发送 ${CHAT_IMAGE_LIMIT} 张图片。`); return }
    setImageBusy(true)
    try {
      const prepared: ChatImage[] = []
      for (const file of list) {
        if (file.type.startsWith('video/')) {
          // 视频抽帧：按秒抽帧转成图片发给模型看
          const frames = await prepareChatVideo(file, Math.min(CHAT_VIDEO_MAX_FRAMES, Math.max(1, CHAT_IMAGE_LIMIT - pendingImages.length - prepared.length)))
          prepared.push(...frames)
        } else {
          prepared.push(await prepareChatImage(file))
        }
      }
      setPendingImages((current) => [...current, ...prepared].slice(0, CHAT_IMAGE_LIMIT))
      setChatError('')
    } catch (error) {
      setChatError(error instanceof Error ? error.message : '文件处理失败，换一个试试。')
    } finally { setImageBusy(false) }
  }

  // ---------- v415 小手机聊天背景 ----------
  const ensurePhoneWalls = async () => {
    const box = phoneWallLoad.current
    if (box.state === 'ok' || box.state === 'loading') return
    if (box.state === 'failed' && Date.now() - box.at < 5000) return
    box.state = 'loading'
    const result = await loadPhoneWallpapers()
    box.at = Date.now()
    // 读失败不当成空的：不让她改，免得一存把原来的背景全盖掉（顾祁砚 1.0.129 教训）。
    if (!result.ok) { box.state = 'failed'; setPhoneWallReady(false); return }
    box.walls = result.walls
    box.state = 'ok'
    setPhoneWalls(result.walls)
    setPhoneWallReady(true)
  }
  const storePhoneWalls = (next: PhoneWallpapers, delay = 0) => {
    const box = phoneWallLoad.current
    if (box.state !== 'ok') { setPhoneWallStatus('背景还没读出来，这次先不改，等一下再试'); return false }
    box.walls = next
    setPhoneWalls(next)
    window.clearTimeout(phoneWallSaveTimer.current)
    const save = () => { savePhoneWallpapers(phoneWallLoad.current.walls).catch(() => setPhoneWallStatus('背景没存上，手机空间可能不够了')) }
    if (delay > 0) phoneWallSaveTimer.current = window.setTimeout(save, delay)
    else save()
    return true
  }
  const pickPhoneWall = async (scope: PhoneWallScope, conversationId: string, file: File) => {
    if (!looksLikeWallImage(file)) { setPhoneWallStatus('请选一张图片'); return }
    await ensurePhoneWalls()
    if (phoneWallLoad.current.state !== 'ok') { setPhoneWallStatus('背景还没读出来，这次先不改，等一下再试'); return }
    setPhoneWallStatus('正在处理这张图…')
    try {
      const image = await phoneWallFromFile(file)
      const walls = phoneWallLoad.current.walls
      const old = scope === 'all' ? walls.all : walls.chats[conversationId]
      const wall: PhoneWall = { image, dim: old?.image ? old.dim : 0, ts: Date.now() }
      if (storePhoneWalls(setPhoneWall(walls, scope, conversationId, wall))) setPhoneWallStatus(scope === 'all' ? '所有小手机聊天的背景换好了' : '这个聊天的背景换好了')
    } catch { setPhoneWallStatus('这张图读不出来，换一张试试') }
  }
  const dimPhoneWall = (scope: PhoneWallScope, conversationId: string, dim: number) => {
    const walls = phoneWallLoad.current.walls
    const old = scope === 'all' ? walls.all : walls.chats[conversationId]
    if (!old?.image) return
    storePhoneWalls(setPhoneWall(walls, scope, conversationId, { ...old, dim: clampDim(dim) }), 400)
  }
  const phoneWallLabel = (conversationId: string) => {
    const shown = resolvePhoneWall(phoneWalls, conversationId)
    return shown.from === 'chat' ? (shown.wall?.image ? '自己的图' : '浅灰') : shown.from === 'all' ? '跟随默认' : ''
  }
  useEffect(() => { if (page === 'chat' && activeConversation?.phone) void ensurePhoneWalls() })
  // v415：分段气泡开关去掉了，旧的保存值不再读，顺手清掉。
  useEffect(() => { try { localStorage.removeItem('weijing.phoneSplitBubbles') } catch { /* 无所谓 */ } }, [])

  // ---------- v413 小手机表情包 ----------
  const flashPhoneToast = (text: string, ms = 2600) => {
    window.clearTimeout(phoneToastTimer.current)
    setPhoneToast(text)
    phoneToastTimer.current = window.setTimeout(() => setPhoneToast(''), ms)
  }
  const ensurePhoneStickers = async () => {
    const box = phoneStickerLoad.current
    if (box.state === 'ok') return box.list
    if (box.state === 'loading') return box.list
    box.state = 'loading'
    const result = await loadPhoneStickers()
    if (!result.ok) { box.state = 'failed'; return box.list }
    // 读的这段时间里新加的（极少）并在前面。
    box.list = [...box.list.filter((item) => !result.list.some((old) => old.id === item.id)), ...result.list]
    box.state = 'ok'
    setPhoneStickers(box.list)
    return box.list
  }
  const storePhoneStickers = async (list: PhoneStickerItem[]) => {
    const box = phoneStickerLoad.current
    if (box.state !== 'ok') { flashPhoneToast('表情库还没读出来，这次先不存，等一下再试'); return false }
    box.list = list
    setPhoneStickers(list)
    try { await savePhoneStickers(list); return true } catch { flashPhoneToast('表情没存上，手机空间可能不够了'); return false }
  }
  /** 存进表情库；返回和 files 一一对应的新表情（没存上的是 undefined）。 */
  const addPhoneStickers = async (files: File[]) => {
    await ensurePhoneStickers()
    const made: Array<PhoneStickerItem | undefined> = files.map(() => undefined)
    if (phoneStickerLoad.current.state !== 'ok') { flashPhoneToast('表情库还没读出来，这次先不存，等一下再试'); return made }
    let count = 0
    let flattened = 0
    for (const [index, file] of files.entries()) {
      if (!looksLikeImage(file)) continue
      try {
        const result = await stickerFromFile(file, phoneStickerLoad.current.list.length + count)
        made[index] = result.item
        count += 1
        if (result.flattened) flattened += 1
      } catch { /* 这一张读不出来就跳过 */ }
    }
    const added = made.filter((item): item is PhoneStickerItem => Boolean(item))
    if (!added.length) { flashPhoneToast('请选图片'); return made }
    const saved = await storePhoneStickers([...[...added].reverse(), ...phoneStickerLoad.current.list])
    if (!saved) return files.map(() => undefined)
    flashPhoneToast(`已存 ${added.length} 个表情；长按可以改名，他按名字用${flattened ? `。有 ${flattened} 张动图超过 3MB，存成了静图` : ''}`, flattened ? 4200 : 2600)
    return made
  }
  const editPhoneSticker = async (item: PhoneStickerItem) => {
    const name = window.prompt('给这个表情起个名字（他发 [表情:名字] 就会用它）。清空 = 删除', item.name)
    if (name == null) return
    const list = phoneStickerLoad.current.list
    if (!name.trim()) {
      if (!window.confirm('删除这个表情？')) return
      await storePhoneStickers(list.filter((entry) => entry.id !== item.id))
      return
    }
    await storePhoneStickers(list.map((entry) => entry.id === item.id ? { ...entry, name: name.trim().replace(/[[\]［］\n]/g, '').slice(0, STICKER_NAME_MAX) || entry.name } : entry))
  }
  const sendPhoneSticker = (sticker: MessageSticker, images?: ChatImage[], text?: string) => {
    if (!activeConversation?.phone) return
    if (isGenerating || phoneTurnRunningRef.current.has(activeConversation.id)) abortConversation(activeConversation.id)   // v414：跟发字一样，先收住这一轮
    void sendMessage(text ?? stickerToken(sticker.name), undefined, undefined, undefined, { sticker, images })
  }
  sendPhoneStickerRef.current = sendPhoneSticker   // v502 粘贴表情要等存图（异步）：发的时候用最新一次渲染的版本，别拿旧的聊天记录
  /** v498：像微信一样——粘贴进来的图（输入法里点的表情、复制的表情）直接当表情发出去，不再弹「当表情 / 当照片」。
   *  输入框里已经打的字不动；多张依次发。想当照片发走「＋」→ 相册。 */
  const sendPastedStickers = async (files: File[]) => {
    const images = files.filter(looksLikeImage).slice(0, 9)
    if (!images.length || !activeConversation?.phone) return false   // 只看开头这一下；真正发送走 sendPhoneStickerRef（最新的 activeConversation）
    phonePasteAt.current = Date.now()
    for (const [index, file] of images.entries()) {
      try {
        const still = await shrinkSticker(file, PASTE_STILL_SIDE, true)
        const anim = isMaybeAnimated(file) && file.size <= PASTE_ANIM_MAX_BYTES ? await readDataUrl(file) : ''
        // v500：原动图存 weijing.stickerAnims（按内容去重，只写这一次），消息上只留 id——不再让每次写聊天记录都拖着几百 KB 的图。
        const animRef = anim ? await saveStickerAnim(anim) : ''
        const image: ChatImage = { id: crypto.randomUUID(), dataUrl: still.dataUrl, width: still.width, height: still.height }
        sendPhoneStickerRef.current({ name: '表情', ...(animRef ? { animRef } : {}) }, [image], '[表情]')
      } catch { flashPhoneToast('这张没发出去，换一张试试') }
      if (index < images.length - 1) await new Promise((resolve) => setTimeout(resolve, 60))
    }
    try {
      if (!localStorage.getItem('weijing.pasteStickerTip')) {
        localStorage.setItem('weijing.pasteStickerTip', '1')
        flashPhoneToast('粘贴的图直接当表情发出去了；长按它点「添加」能存进表情。想当照片发，用「＋」→ 相册', 4800)
      }
    } catch { /* 无所谓 */ }
    return true
  }
  /** 剪贴板 HTML 里内嵌的 data:/blob: 图转成文件。 */
  const filesFromPastedSources = async (sources: string[]) => {
    const files: File[] = []
    for (const src of sources) {
      try { const blob = await (await fetch(src)).blob(); if (/^image\//.test(blob.type)) files.push(new File([blob], `粘贴.${blob.type.split('/')[1] || 'png'}`, { type: blob.type })) } catch { /* 读不出来跳过 */ }
    }
    return files
  }
  const pastePhoneClipboard = async () => {
    const clip = typeof navigator !== 'undefined' ? navigator.clipboard : undefined
    if (!clip || typeof clip.read !== 'function') { flashPhoneToast('这里读不了剪贴板：在输入框里长按 → 粘贴', 3600); return }
    let items: ClipboardItems
    try { items = await clip.read() } catch (error) { flashPhoneToast(error instanceof Error && error.name === 'NotAllowedError' ? '没读到剪贴板：要点一下系统弹出的「粘贴」' : '剪贴板里没读到图片', 3600); return }
    const files: File[] = []
    for (const item of items) {
      const type = item.types.find((entry) => /^image\//.test(entry))
      if (type) {
        try { const blob = await item.getType(type); files.push(new File([blob], `粘贴.${type.split('/')[1] || 'png'}`, { type })) } catch { /* 这一项读不出来 */ }
      } else if (item.types.includes('text/html')) {
        try { files.push(...await filesFromPastedSources(pastedImageSources(await (await item.getType('text/html')).text()))) } catch { /* 没有 */ }
      }
    }
    if (!await sendPastedStickers(files)) flashPhoneToast('剪贴板里没有图片：先在微信输入法里点一下表情（或复制一张表情）', 3600)
  }
  const onPhoneComposerPaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!activeConversation?.phone) return
    const data = event.clipboardData
    if (!data) return
    const files = imageFilesFromTransfer(data)
    if (files.length) {
      event.preventDefault()   // 不弹选择单、不碰输入框里的字，键盘也不收（还能接着点下一个表情）
      void sendPastedStickers(files)
      return
    }
    // 输入法 / 网页插的是 <img src="data:…">（富文本），纯文字为空时才接，免得吞掉正常粘贴的字。
    const sources = pastedImageSources(data.getData?.('text/html'))
    if (sources.length && !(data.getData?.('text/plain') || '').trim()) {
      event.preventDefault()
      phonePasteAt.current = Date.now()
      void filesFromPastedSources(sources).then((list) => { if (!list.length) flashPhoneToast('这张图读不出来，换一张试试'); else void sendPastedStickers(list) })
    }
  }
  /** v498：有的输入法不走 paste，走 beforeinput（insertFromPaste / insertReplacementText…）带 dataTransfer。 */
  const onPhoneComposerBeforeInput = (event: InputEvent) => {
    if (!activeConversation?.phone) return
    if (!/^insert(FromPaste|FromDrop|ReplacementText|FromYank)/.test(event.inputType || '')) return
    const files = imageFilesFromTransfer(event.dataTransfer)
    const sources = files.length ? [] : pastedImageSources(event.dataTransfer?.getData('text/html'))
    if (!files.length && !sources.length) return
    event.preventDefault()
    if (Date.now() - phonePasteAt.current < 800) return   // paste 已经发过这张
    phonePasteAt.current = Date.now()
    if (files.length) void sendPastedStickers(files)
    else void filesFromPastedSources(sources).then((list) => { if (list.length) void sendPastedStickers(list) })
  }
  const phoneBeforeInputRef = useRef(onPhoneComposerBeforeInput)
  phoneBeforeInputRef.current = onPhoneComposerBeforeInput
  useEffect(() => {
    const box = composerRef.current
    if (!box || page !== 'chat') return
    const listener = (event: Event) => phoneBeforeInputRef.current(event as InputEvent)
    box.addEventListener('beforeinput', listener)
    return () => box.removeEventListener('beforeinput', listener)
  }, [page, activeConversationId])
  /** v498：长按聊天里的表情 →「添加」：存进她的表情（动图存动图），已有的不重复存。 */
  const collectPhoneSticker = async (dataUrl: string) => {
    await ensurePhoneStickers()
    const box = phoneStickerLoad.current
    if (box.state !== 'ok') { flashPhoneToast('表情库还没读出来，等一下再试'); return }
    if (box.list.some((item) => item.dataUrl === dataUrl)) { flashPhoneToast('已经添加过了'); return }
    if (await storePhoneStickers([collectedSticker(dataUrl, box.list.length), ...box.list])) flashPhoneToast('已添加表情')
  }
  useEffect(() => { if (activeConversation?.phone) void ensurePhoneStickers() })

  const maybeGenerateAutomaticPlotImage = async (source: Conversation) => {
    const plot = source.temporaryPlot
    if (plotImageGeneration.mode !== 'automatic' || !plot?.text.trim() || (plot.images?.length || 0) >= 4) return source
    if (!plotImageGeneration.baseUrl.trim() || !plotImageGeneration.model.trim() || !plotImageGeneration.apiKey.trim()) { setChatError('自动配图未生成：请先在应用设置里填写图片 Base URL、模型和密钥。'); return source }
    try {
      const image = await generatePlotImage(plotImageGeneration, buildPlotImagePrompt(plot.text), `本轮配图 ${(plot.images?.length || 0) + 1}`)
      const nextPlot = { ...plot, images: [...plot.images || [], image], id: crypto.randomUUID() }
      setTodayPlotImageCount(readTodayGeneratedPlotImageCount())
      const next = { ...source, temporaryPlot: nextPlot, updatedAt: Date.now() }
      setConversations((current) => current.map((item) => item.id === source.id ? next : item))
      return next
    } catch (error) {
      setChatError(error instanceof Error ? `自动配图失败：${error.message}` : '自动配图失败，本轮继续不带图发送。')
      return source
    }
  }

  // v432：AI 工坊参考卡也读他们以往剧本、群聊、独立窗口的记忆（摘要 + 按她这句召回的片段）。
  const workshopRefMemory = (cards: Character[], request: string, history: { role: string; content: string }[]) => workshopReferenceMemory(cards, { conversations, memoryEntries: memoryEntries as unknown as CameoMemorySources['memoryEntries'], characters, personaState: isPersonaStoreHydrated() ? getPersonaState() : null, userName: globalIdentity.name }, request, history)
  /** v432：长剧情里有客串者的一轮——每人单独请求，主角那次和以前一模一样。 */
  const runCameoTurn = async (conversation: Conversation, baseMessages: Message[], plan: CameoTurnStep[], cameos: ReturnType<typeof presentCameos>) => {
    const stopRevision = conversationStopRevisions.current.get(conversation.id) || 0
    const mainCharacter = characters.find((item) => item.id === conversation.characterId) || activeCharacter
    // 她 @ 了人（第一位就是被 @ 的）就只请被 @ 的；没 @ 时主角先回，主角叫到的客串者再接。
    const natural = conversation.cameoReplyMode !== 'mention' && !plan[0]?.mentioned
    const queue = [...plan]
    const done: string[] = []
    let current = baseMessages
    while (queue.length) {
      const step = queue.shift()!
      if ((conversationStopRevisions.current.get(conversation.id) || 0) !== stopRevision) break
      const speaker = step.main ? mainCharacter : cameos.find((item) => item.characterId === step.id)?.character
      if (!speaker) continue
      const next = step.main
        ? await generateAssistant(conversation, current)
        : await generateAssistant(conversation, current, speaker, conversationApiFor(conversation, speaker.id, api), { explicitlyMentioned: step.mentioned, cameoAllowSkip: step.allowSkip })
      done.push(step.id)
      if ((conversationStopRevisions.current.get(conversation.id) || 0) !== stopRevision) break
      if (next.length === current.length) { if (step.main) break; continue }
      if (next[next.length - 1]?.finishReason === 'connection_interrupted') break
      current = next
      // 自然接话：主角这段里叫到名字的客串者接着说（可 [不接话]）。
      if (step.main && natural) queue.push(...followUpCameos(next[next.length - 1]?.text || '', cameos, [...done, ...queue.map((item) => item.id)]))
    }
    return current
  }

  const sendMessage = async (textOverride?: string, historyOverride?: Message[], conversationOverride?: Conversation, phoneGame?: PhoneGameRound, stickerSend?: { sticker: MessageSticker; images?: ChatImage[] }, extraFields?: Pick<Message, 'takeout' | 'asAlt' | 'altName' | 'altAvatar'>) => {
    const text = (textOverride ?? draft).trim()
    // Only a composer send carries the staged pictures; edit/resend paths pass textOverride.
    // v413 表情：自带一张静图（粘贴的表情给模型看），不动输入栏里待发的图和草稿。
    const images = stickerSend ? stickerSend.images || [] : textOverride === undefined ? pendingImages : []
    const stickerField = stickerSend ? { sticker: stickerSend.sticker } : {}
    // v473 谁是卧底进行中：不打断正在描述的群友，空发送也不叫大家闲聊。
    const undercoverLive = activeConversation?.phone && !activeConversation.phone.dm ? readUndercover(activeConversation.phone.undercover) : undefined
    const undercoverActive = Boolean(undercoverLive && undercoverLive.phase !== 'over')
    if (undercoverActive && !text && !images.length && textOverride === undefined) { flashPhoneToast('谁是卧底进行中：轮到你时直接发一句描述'); return }
    if (!text && !images.length && textOverride === undefined && activeConversation?.phone && !isGenerating) {
      // v414：她这一串还在等 → 空着点发送 = 说完了，马上回；否则让大家自己聊几句。
      if (phoneBurstRef.current.timer && phoneBurstRef.current.convId === activeConversation.id) { await firePhoneBurstRef.current(); return }
      await phoneChatterRound(activeConversation); return
    }
    // v414（顾祁砚 1.0.121）：他们还在回时她又发 → 先收住这一轮（后面排着的人不再接），她这条排在后面。
    if (activeConversation?.phone && !undercoverActive && (isGenerating || phoneTurnRunningRef.current.has(activeConversation.id)) && (textOverride === undefined || stickerSend) && (text || images.length) && (!conversationOverride || conversationOverride.id === activeConversation.id)) abortConversation(activeConversation.id)
    if (!text && !images.length) return
    if (imageBusy && textOverride === undefined) return
    if (images.length && !stickerSend) setPendingImages([])
    let conversation = conversationOverride || activeConversation
    if (!conversation) {
      conversation = { ...createConversation(activeCharacter), personaId: activePersonaId }
      setConversations((current) => [...current, conversation!])
      setActiveConversationId(conversation.id)
    }
    if (phoneGame && conversation.phone && !conversation.phone.dm) conversation = { ...conversation, phone: { ...conversation.phone, game: phoneGame } }
    // v408：闲置超过 2 小时的旧游戏，在她下一次发消息时顺手清掉。
    const staleGame = !phoneGame && Boolean(conversation.phone?.game) && !isPhoneGameLive(conversation.phone?.game)
    if (staleGame && conversation.phone) conversation = { ...conversation, phone: { ...conversation.phone, game: undefined } }
    if (textOverride === undefined && !phoneGame && !conversation.phone) conversation = await maybeGenerateAutomaticPlotImage(conversation)
    requestChatLatestScroll(conversation.id)
    const sourceMessages = historyOverride ?? messages
    if (!phoneGame && !stickerSend) setDraft('')
    // A composer send (no override) closes the soft keyboard on touch devices;
    // edit/resend paths pass textOverride and keep whatever focus they had.
    if (textOverride === undefined) dismissComposerKeyboard([composerRef.current, expandedComposerRef.current])
    if (conversation.kind === 'group') {
      const stopRevision = conversationStopRevisions.current.get(conversation.id) || 0
      const participantIds = conversation.participantIds || []
      const participants = participantIds.map((id) => {
        const character = characters.find((item) => item.id === id)
        return { id, name: character?.name || '' }
      })
      // v416 小手机：@名字 像微信那样留在她的气泡里；只有 @（没别的话）就不留气泡，只把人叫出来。普通群聊照旧把 @ 去掉。
      const phoneAt = conversation.phone && !conversation.phone.dm ? parsePhoneUserMentions(text, participants) : null
      // v489 她在这个群选了「其他身份」：这条用马甲发（游戏 / 谁是卧底 / 外卖 / 编辑重发等路径照旧用她本人）。
      const speakingAlt = conversation.phone && !conversation.phone.dm && !phoneGame && !extraFields && !undercoverActive && (textOverride === undefined || stickerSend) ? currentPhoneAlt(conversationsRef.current.find((item) => item.id === conversation!.id)?.phone ?? conversation.phone) : undefined
      const mentionOnly = Boolean(phoneAt && !phoneGame && !images.length && !stickerSend && !speakingAlt && !extraFields?.asAlt && isPhoneMentionOnly(text, participants))
      const visibleText = mentionOnly ? '' : conversation.phone ? normalizeMentionText(text) : stripParticipantMentions(text, participants)
      // 引用回复只属于小手机，并且只跟着输入框发送（编辑重发等路径不带）。
      const activeQuote = conversation.phone && textOverride === undefined && quoteDraft?.conversationId === conversation.id ? { messageId: quoteDraft.messageId, author: quoteDraft.author, text: quoteDraft.text } : undefined
      if (activeQuote && (visibleText || images.length)) setQuoteDraft(null)
      const quotedIds = conversation.phone ? quotedParticipantIds(activeQuote, participants, sourceMessages) : []
      // 被引用的成员和 @ 一样算被点名。
      const mentionedIds = prioritizeAddressed(phoneAt ? phoneAt.ids : findMentionedParticipantIds(text, participants), quotedIds)
      const userMessage = visibleText || images.length ? { id: nextMessageId(sourceMessages), role: 'user' as const, text: visibleText, ...(phoneGame ? { phoneGame } : {}), ...(images.length ? { images } : {}), ...(activeQuote ? { quote: activeQuote } : {}), ...stickerField, ...(extraFields || {}), ...phoneAltMessageFields(speakingAlt) } : null
      let baseMessages: Message[] = userMessage ? [...sourceMessages, userMessage] : sourceMessages
      // v414 连发：同一串里前一条带来的剧情更新提示留到这一串回完。
      if (!(phoneBurstRef.current.timer && phoneBurstRef.current.convId === conversation.id)) phoneStoryNoteRef.current = null
      if (conversation.phone && !conversation.phone.dm && userMessage) {
        const story = computeStoryUpdates(conversation.phone.bindings, conversation.phone.storySeen, (id) => conversations.find((item) => item.id === id)?.messages.length)
        const updates = story.updates.filter((update) => participantIds.includes(update.characterId)).map((update) => ({ ...update, name: characters.find((item) => item.id === update.characterId)?.name || '' })).filter((update) => update.name)
        if (updates.length) {
          phoneStoryNoteRef.current = { conversationId: conversation.id, note: buildStoryUpdateNote(updates) }
          let noticeId = Math.max(nextMessageId(sourceMessages), Date.now())
          const notices: Message[] = updates.map((update) => ({ id: noticeId++, role: 'assistant', text: storyUpdateNotice(update.name, update.count), phoneNotice: true }))
          baseMessages = [...sourceMessages, ...notices, { ...userMessage, id: noticeId }]
        }
        if (story.changed) {
          const seen = story.seen
          conversation = { ...conversation, phone: { ...conversation.phone, storySeen: seen } }
          const conversationId = conversation.id
          setConversations((current) => current.map((item) => item.id === conversationId && item.phone ? { ...item, phone: { ...item.phone, storySeen: seen } } : item))
        }
      }
      // v472 离开 20 分钟以上回来：她这句前面先插一条「离开了多久」灰字（进大家的聊天记录）。
      if (conversation.phone && userMessage && !phoneGame && !userMessage.asAlt) {
        const away = phoneAwayNotice(sourceMessages, identityFor(conversation).name, Date.now())
        if (away) {
          const rest = baseMessages.slice(sourceMessages.length)
          const awayId = rest[0]?.id ?? nextMessageId(sourceMessages)
          const awayLine: Message = { id: awayId, role: 'assistant', text: away.text, phoneNotice: true, phoneMute: { kind: 'away', targetId: '', targetName: '', history: away.history } }
          baseMessages = [...sourceMessages, awayLine, ...rest.map((message, index) => ({ ...message, id: awayId + 1 + index }))]
        }
      }
      setConversations((current) => current.map((item) => item.id === conversation.id ? { ...item, ...(phoneGame && item.phone ? { phone: { ...item.phone, game: phoneGame } } : staleGame && item.phone ? { phone: { ...item.phone, game: undefined } } : {}), messages: baseMessages, updatedAt: Date.now() } : item))
      // “暂停角色扮演” is intentionally stored as a visible boundary in the
      // transcript, but it must never be routed to a character or director.
      // The next actual message resumes from this exact point.
      if (isRoleplayPauseCommand(visibleText)) {
        setChatError('')
        return
      }
      // v414 小手机（群聊 + 私聊）：照顾祁砚——她停手 ~3 秒（最多 15 秒）才叫他们回，这一串一起回；谁回由 runPhoneTurn 定。
      if (conversation.phone) {
        // 引用不算 @：被引用的人在 planPhoneGroupTurn 里加分（几乎总是先回），别人也可以接。
        const atIds = phoneAt ? phoneAt.ids : findMentionedParticipantIds(text, participants)
        // v473 谁是卧底进行中：轮到她描述，这条就是她的描述（推进到下一位）；没轮到她就只留在群里，不叫人回（免得串词、打断描述）。
        const undercoverNow = !conversation.phone.dm && !phoneGame ? readUndercover(conversationsRef.current.find((item) => item.id === conversation!.id)?.phone?.undercover ?? conversation.phone.undercover) : undefined
        if (undercoverNow && undercoverNow.phase !== 'over') {
          const mySeat = undercoverUserSeat(undercoverNow)
          if (mySeat >= 0 && describingSeat(undercoverNow) === mySeat && visibleText) recordUndercoverClue(conversation.id, undercoverNow.id, mySeat, visibleText)
          else if (Date.now() - undercoverToastAt.current > 8000) { undercoverToastAt.current = Date.now(); flashPhoneToast(undercoverNow.phase === 'vote' ? '投票中：点顶上的横幅去投票' : '还没轮到你描述，大家先专心玩') }
          setChatError('')
          return
        }
        if (mentionOnly) {
          // v416：只 @ 了人。她还有一串在等 → 把 @ 并进去马上回；否则直接叫被 @ 的人接着最近的聊天回她（不等 3 秒、没有气泡可等）。
          // 走连发那条路：还有人在回（刚被停住、还没收完）也会等一下再叫，不会被丢掉。
          armPhoneBurst(conversation.id, atIds, quotedIds, Boolean(phoneAt?.everyone), true)
          await firePhoneBurstRef.current()
          return
        }
        if (!phoneGame && (textOverride === undefined || stickerSend)) { armPhoneBurst(conversation.id, atIds, quotedIds); return }
        await runPhoneTurn(conversation, baseMessages, { mentionedIds: atIds, quotedIds, stopRevision, ...(phoneGame ? { order: phoneGameSpeakers(phoneGame, participantIds) } : {}) })
        return
      }
      const lastSpeakerId = [...baseMessages].reverse().find((item) => item.role === 'assistant' && !item.phoneNotice)?.characterId
      const speakerIds = selectGroupSpeakerIds({ participantIds, mentionedIds, mode: groupReplyMode, directorCharacterId: conversation.directorCharacterId, lastSpeakerId, text })
      if (!speakerIds.length) {
        // Specified mode waits silently until the user explicitly chooses a speaker with @.
        setChatError('')
        return
      }
      setChatError('')
      let groupMessages = baseMessages
      for (const speakerId of speakerIds) {
        if ((conversationStopRevisions.current.get(conversation.id) || 0) !== stopRevision) break
        const speaker = characters.find((item) => item.id === speakerId)
        if (!speaker || phoneQuitRef.current.has(`${conversation.id}:${speakerId}`)) continue
        const channel = conversationApiFor(conversation, speakerId, api)
        const nextGroupMessages = await generateAssistant(conversation, groupMessages, speaker, channel, { explicitlyMentioned: mentionedIds.includes(speakerId) })
        if ((conversationStopRevisions.current.get(conversation.id) || 0) !== stopRevision) break
        if (nextGroupMessages.length === groupMessages.length) {
          if (conversation.phone) continue
          break
        }
        if (!conversation.phone && nextGroupMessages[nextGroupMessages.length - 1]?.finishReason === 'connection_interrupted') break
        groupMessages = nextGroupMessages
      }
      const memoryCharacter = characters.find((item) => item.id === participantIds[0]) || activeCharacter
      const groupMemoryConfig = memoryConfigFor(memoryCharacter.id)
      const summarizedCount = Math.min(conversation.memorySummarizedCount || 0, groupMessages.length)
      if (groupMemoryConfig.autoEvery > 0 && groupMessages.length - summarizedCount >= groupMemoryConfig.autoEvery && groupMemoryConfig.api.apiKey) void summarizeMemory(groupMessages, conversation, memoryCharacter)
      return
    }
    // v432 拉客串：有在场客串者时按 @ / 自然接话依次请人；没有客串者 = 原样只请主角。
    const cameoList = presentCameos(conversation, characters)
    const cameoMainCharacter = characters.find((item) => item.id === conversation!.characterId) || activeCharacter
    const cameoPlan = cameoList.length ? planCameoTurn({ text, main: { id: cameoMainCharacter.id, name: cameoMainCharacter.name }, cameos: cameoList, mode: conversation.cameoReplyMode }) : null
    const sentText = cameoPlan ? stripCameoMentions(text, [cameoMainCharacter.name, ...cameoList.map((item) => item.character.name)]) || (images.length ? '' : text) : text
    const userMessage = { id: nextMessageId(sourceMessages), role: 'user' as const, text: sentText, ...(images.length ? { images } : {}), ...stickerField }
    const baseMessages: Message[] = [...sourceMessages, userMessage]
    if (cameoPlan) await runCameoTurn(conversation, baseMessages, cameoPlan, cameoList)
    else await generateAssistant(conversation, baseMessages)
    // v401：长剧情不再定时唤醒（她说「长剧情这个提醒可以不要」）；人格窗口的照旧。localStorage weijing.storyWake=1 可恢复。
    if (roleWake.enabled && !conversation.phone && storyWakeOn()) {
      const latest = conversationsRef.current.find((item) => item.id === conversation!.id) || { ...conversation, messages: baseMessages }
      const character = characters.find((item) => item.id === conversation!.characterId) || activeCharacter
      const deviceId = pushOn() ? pushDeviceId() : ''
      const personaSummary = [character.description, character.greeting, character.systemPrompt].filter(Boolean).join('\n')
      // v371：多带 wake 包（这一轮的稳定 system 原样 + 近期原文；长剧情消息没有时间戳，醒来时按同步时间算）
      const wakeSchedule = scheduleEnabled ? scheduleContextWithEditHint(findSchedule(character.id, beijingDate()) || fallbackSchedule(beijingDate(), character.id)) : ''
      const wake = buildWakePackage({ system: [getStoryWakeSnapshot(conversation.id)?.system || personaSummary, wakeSchedule].filter(Boolean).join('\n'), messages: latest.messages.map((message) => ({ role: message.role, text: message.text, images: message.images, proactive: Boolean((message as { roleWakeId?: string }).roleWakeId) })), userName: identity.name })
      void syncRoleWake({ roleId: character.id, roleName: character.name, personaSummary, recentSummary: roleWakeRecentSummary(latest.messages), lastChatAt: Date.now(), ...(deviceId ? { pushDevice: deviceId, pushUrl: pushAppUrl() } : {}), wake: wake.pkg }, roleWake)
    }
  }

  const closeMentionPicker = useCallback(() => setMentionPickerOpen(false), [])
  // Stable identity so the memoised MentionPicker doesn't re-render with every App render.
  const insertGroupMention = useCallback((name: string) => {
    setDraft((current) => /[@＠][^@＠\s]*$/.test(current) ? current.replace(/[@＠][^@＠\s]*$/, `@${name} `) : `${current}${current && !/\s$/.test(current) ? ' ' : ''}@${name} `)
    setMentionPickerOpen(false)
    window.requestAnimationFrame(() => composerRef.current?.focus())
  }, [])

  const copyMessage = async (message: Message) => {
    try { await navigator.clipboard.writeText(message.text) } catch {
      const area = document.createElement('textarea'); area.value = message.text; document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove()
    }
    setMessageMenuId(null)
  }

  const editAssistantMessage = (message: Message) => {
    setMessageMenuId(null)
    setMessageEditor({ mode: 'assistant', messageId: message.id, text: message.text })
  }

  const withdrawMessage = (message: Message) => {
    if (!activeConversation) return
    const index = activeConversation.messages.findIndex((entry) => entry.id === message.id)
    if (index < 0 || !window.confirm('从这条消息开始撤回剧情？这条消息以及后面的全部消息都会移除。')) return
    markStoryHistoryForReview(activeConversation.id)
    setConversations((current) => current.map((item) => item.id === activeConversation.id ? rewriteConversationHistory(item, item.messages.slice(0, index)) : item))
    setMessageMenuId(null)
  }

  const deleteMessage = (message: Message) => {
    if (!activeConversation || !window.confirm('只删除这一条消息？前后的剧情都会保留。')) return
    markStoryHistoryForReview(activeConversation.id)
    setConversations((current) => current.map((item) => {
      if (item.id !== activeConversation.id) return item
      const nextMessages = item.messages.filter((entry) => entry.id !== message.id)
      return rewriteConversationHistory(item, nextMessages)
    }))
    setMessageMenuId(null)
  }

  /** v452 小手机撤回（像微信）：她自己的消息原地变灰字，原文 / 图片从存储里清掉；成员只看到【她撤回了一条消息】。不限时。 */
  const recallPhoneMessage = (message: Message) => {
    const conv = activeConversation
    if (!conv?.phone || !canRecallPhoneMessage(message)) return
    const live = conversationsRef.current.find((item) => item.id === conv.id) || conv
    const wasPending = phoneUnanswered(live.messages).some((item) => item.id === message.id)
    const nextMessages = applyPhoneRecall(live.messages, message.id, phoneAuthorName(message, identityFor(conv).name, conv.phone))
    const text = (message.text || '').trim()
    // v495 「重新编辑」只回填她自己写的（红包祝福语 / 转账留言 / 礼物附言…），不带系统拼的「🧧 某某 发了…」那行。
    const editable = text ? phoneRecallEditableText(message) : ''
    if (editable) phoneRecallDraftRef.current.set(`${conv.id}:${message.id}`, editable)
    // v495 撤回红包：红包本身也收回（没人抢就整个拿掉，抢过的到此为止），之后的规则段里不再出现它的留言和发送人。
    const packetLine = parseRedPacketLine(message.text || '')
    if (packetLine) {
      const list = readRedPackets()
      const packet = findRedPacket(list, conv.id, packetLine, message.id)
      if (packet) writeRedPackets(withdrawRedPacket(list, packet.id))
    }
    if (quoteDraft?.conversationId === conv.id && quoteDraft.messageId === String(message.id)) setQuoteDraft(null)
    patchPhoneConversation(conv.id, (item) => ({ ...item, messages: applyPhoneRecall(item.messages, message.id, phoneAuthorName(message, identityFor(item).name, item.phone)) }))
    // 还在等「连发 3 秒」的那串只剩这一条：撤回了就不用叫人回了。
    const burst = phoneBurstRef.current
    if (wasPending && burst.timer && burst.convId === conv.id && !phoneUnanswered(nextMessages).length) {
      window.clearTimeout(burst.timer)
      phoneBurstRef.current = { timer: null, convId: '', firstAt: 0, mentioned: [], quoted: [] }
    }
    setMessageMenuId(null)
    setPhoneMenu(null)
  }
  const reeditRecalledMessage = (message: Message) => {
    const conv = activeConversation
    if (!conv) return
    const key = `${conv.id}:${message.id}`
    const text = phoneRecallDraftRef.current.get(key)
    if (!text) return
    phoneRecallDraftRef.current.delete(key)
    setDraft((current) => current.trim() ? `${current}${text}` : text)
    window.requestAnimationFrame(() => composerRef.current?.focus())
  }

  /** v502 点「没连上 · 点一下重试」：删掉这串后面的失败灰字，按她还没人回的那串（带 @ / @所有人 / 引用）重跑一轮。 */
  const retryPhoneRound = (message: Message) => {
    const conversation = activeConversation
    if (!conversation?.phone || !isPhoneFailNotice(message)) return
    const id = conversation.id
    if (generationControllers.current.has(id) || phoneTurnRunningRef.current.has(id)) abortConversation(id)
    const burst = phoneBurstRef.current
    if (burst.timer && burst.convId === id) { window.clearTimeout(burst.timer); phoneBurstRef.current = { timer: null, convId: '', firstAt: 0, mentioned: [], quoted: [] } }
    const live = conversationsRef.current.find((item) => item.id === id) || conversation
    const cleaned = dropPhoneFailNotices(live.messages, message.id)
    const next: Conversation = { ...live, messages: cleaned, updatedAt: Date.now() }
    conversationsRef.current = conversationsRef.current.map((item) => item.id === id ? next : item)
    setConversations((current) => current.map((item) => item.id === id ? { ...item, messages: dropPhoneFailNotices(item.messages, message.id), updatedAt: Date.now() } : item))
    const unanswered = phoneUnanswered(cleaned)
    const participants = (live.participantIds || []).map((pid) => ({ id: pid, name: characters.find((item) => item.id === pid)?.name || '' }))
    const run = async () => {
      try {
        if (unanswered.length) {
          const callers = live.phone?.dm ? { mentionedIds: [], quotedIds: [], everyone: false } : phoneRetryCallers(unanswered, participants, parsePhoneUserMentions)
          await runPhoneTurn(next, cleaned, callers)
        } else if (message.characterId && (live.participantIds || []).includes(message.characterId)) {
          await runPhoneTurn(next, cleaned, { order: [message.characterId], continueWithoutUser: true })   // 她那串已经有人回过：只让没连上的这位再接一句
        }
      } catch (error) { setChatError(error instanceof Error ? error.message : '回复失败') }
    }
    window.setTimeout(() => { void run() }, 0)
  }

  // 小手机里的系统提示（没连上、剧情更新等）不进模型，删了不动剧情摘要，直接从记录里拿掉（v275）。
  const deletePhoneNotice = (message: Message) => {
    if (!activeConversation || !message.phoneNotice) return
    const id = activeConversation.id
    const failed = message.finishReason === 'request_failed'
    // v337：删「没连上」提示 = 全部删掉，并且这个群以后有人连不上就安静跳过，不再反复弹。
    if (failed) {
      if (!window.confirm('删掉这个群所有「没连上」提示？\n以后这个群有人连不上就安静跳过，不再插提示。')) return
      setConversations((current) => current.map((item) => item.id !== id ? item : { ...item, phone: item.phone ? { ...item.phone, muteFailNotice: true } : item.phone, messages: item.messages.filter((entry) => !(entry.phoneNotice && entry.finishReason === 'request_failed')), updatedAt: Date.now() }))
      return
    }
    if (!window.confirm('删掉这条提示？')) return
    setConversations((current) => current.map((item) => item.id !== id ? item : { ...item, messages: item.messages.filter((entry) => entry.id !== message.id), updatedAt: Date.now() }))
  }

  const regenerateMessage = async (message: Message, extra: Pick<AssistantRequestOptions, 'phoneNudge'> = {}) => {
    if (!activeConversation || isGenerating) return
    const index = messages.findIndex((entry) => entry.id === message.id)
    if (index < 0) return
    const speaker = characters.find((item) => item.id === message.characterId) || activeCharacter
    const channel = conversationApiFor(activeConversation, speaker.id, api)
    if (!isApiChannelComplete(channel) || generationControllers.current.has(activeConversation.id)) {
      setChatError(`请先为 ${speaker.name} 配置完整的 API 渠道。原回复未改变。`)
      return
    }
    if (index < messages.length - 1 && !window.confirm('从这里生成新版本会改变后续剧情。原来的完整剧情将先保存为独立副本，继续吗？')) return
    if (index < messages.length - 1) saveHistoryBackup(activeConversation)
    setMessageMenuId(null)
    const nextMessages = messages.slice(0, index)
    const snapshot = contextAtMessage(activeConversation, message)
    const rewritten = restoreConversationContext(activeConversation, nextMessages, snapshot)
    setConversations((current) => current.map((item) => item.id === activeConversation.id ? rewritten : item))
    // v455 没写出来的那条（没连上的灰字 / 空回复）不当旧版本留：直接在原位置写一条新的，失败了照旧回滚。
    const failedReply = Boolean(activeConversation.phone) && isStageFailedReply(message, message.phoneNotice ? '' : cleanPhoneOutput(message.text || ''))
    await generateAssistant(rewritten, nextMessages, speaker, channel, {
      ...extra,
      ...(failedReply ? {} : { replacement: message }),
      rollbackConversation: activeConversation,
      explicitlyMentioned: true,
      contextOverride: snapshot || captureConversationContext(rewritten, []),
    })
  }

  const saveHistoryBackup = (source: Conversation) => {
    const last = source.messages[source.messages.length - 1]
    if (!last) return
    const saved = forkConversationAtMessage(source, last.id, currentConversationContext(source), crypto.randomUUID(), `${source.title} · 改写前存档`)
    setConversations((current) => [...current, saved.conversation])
    setMemoryEntries((current) => ({ ...current, [saved.conversation.id]: saved.memories as MemoryEntry[] }))
  }

  const switchReplyVersion = (message: Message, version: number) => {
    if (!activeConversation || isGenerating) return
    const chosen = selectReplyAlternative(message, version)
    if (chosen === message || version === (message.selectedAlternative || 0)) return
    const index = messages.findIndex((item) => item.id === message.id)
    if (index < 0) return
    if (index < messages.length - 1 && !window.confirm('切换这条回复后，后续剧情将先存为独立副本，再从所选版本继续。切换吗？')) return
    if (index < messages.length - 1) saveHistoryBackup(activeConversation)
    const snapshot = contextAtMessage(activeConversation, chosen)
    const restored = restoreConversationContext(activeConversation, [...messages.slice(0, index), chosen], snapshot)
    setConversations((current) => current.map((item) => item.id === activeConversation.id ? restored : item))
    setMemoryEntries((current) => replaceConversationMemories(current, activeConversation.id, activeConversation.characterId, restored.historyRevision || 0, (snapshot?.memories || []).map((entry) => ({ ...entry, historyRevision: restored.historyRevision || 0 }))) as MemoryEntryMap)
    markStoryHistoryForReview(activeConversation.id)
    setChatError('')
  }

  const createStoryBranch = (message: Message) => {
    if (!activeConversation || isGenerating) return
    const index = messages.findIndex((item) => item.id === message.id)
    if (index < 0) return
    const hasSnapshot = index === messages.length - 1 || Boolean(contextAtMessage(activeConversation, message))
    if (!hasSnapshot && !window.confirm('这条旧消息没有历史记忆快照。分线会保留此前正文、角色和设置，但不会继承现在的记忆、摘要或项目场记，避免后来的事实穿越。继续吗？')) return
    const title = window.prompt('给这条独立剧情分线起个名字：', `${activeConversation.title} · 分线`)
    if (title === null || !title.trim()) return
    const branch = forkConversationAtMessage(activeConversation, message.id, currentConversationContext(activeConversation), crypto.randomUUID(), title.trim())
    // v511 分叉：分线的表格回到分叉点（用快照；分叉点之前没快照的旧改动回不去）。
    if (branch.conversation.memoryTables) branch.conversation = { ...branch.conversation, memoryTables: rollbackMemoryTables(normalizeMemoryTables(branch.conversation.memoryTables), branch.conversation.messages).tables }
    setConversations((current) => [...current, branch.conversation])
    setMemoryEntries((current) => ({ ...current, [branch.conversation.id]: branch.memories as MemoryEntry[] }))
    setActiveId(branch.conversation.characterId)
    setActiveConversationId(branch.conversation.id)
    setMessageMenuId(null)
    setChatError('')
    requestChatLatestScroll(branch.conversation.id)
  }

  const returnToParentConversation = () => {
    const parent = conversations.find((item) => item.id === activeConversation?.fork?.parentId)
    if (!parent || isGenerating) return
    setActiveId(parent.characterId)
    setActiveConversationId(parent.id)
    setDrawer(null)
    setChatError('')
    requestChatLatestScroll(parent.id)
    replacePage('chat')
  }

  const editAndResendUserMessage = (message: Message) => {
    if (!activeConversation || isGenerating) return
    setMessageMenuId(null)
    setMessageEditor({ mode: 'resend', messageId: message.id, text: message.text })
  }

  const saveMessageEditor = async () => {
    if (!messageEditor || !activeConversation) return
    const text = messageEditor.text.trim()
    if (!text) return
    if (messageEditor.mode === 'assistant') {
      markStoryHistoryForReview(activeConversation.id)
      setConversations((current) => current.map((item) => item.id === activeConversation.id ? rewriteConversationHistory(item, item.messages.map((entry) => entry.id === messageEditor.messageId ? { ...entry, text, finishReason: null } : entry)) : item))
      setMessageEditor(null)
      return
    }
    if (isGenerating) return
    const index = messages.findIndex((entry) => entry.id === messageEditor.messageId)
    if (index < 0) return
    const nextMessages = messages.slice(0, index)
    const rewritten = rewriteConversationHistory(activeConversation, nextMessages)
    markStoryHistoryForReview(activeConversation.id)
    setConversations((current) => current.map((item) => item.id === activeConversation.id ? rewritten : item))
    setMessageEditor(null)
    // v489 改的是她用其他身份发的那条：重发时还是那个身份。
    const original = messages[index]
    const keepAlt = activeConversation.phone && !activeConversation.phone.dm && original.role === 'user' && original.asAlt ? { asAlt: original.asAlt, ...(original.altName ? { altName: original.altName } : {}), ...(original.altAvatar ? { altAvatar: original.altAvatar } : {}) } : undefined
    await sendMessage(text, nextMessages, rewritten, undefined, undefined, keepAlt)
  }

  const exportConversationTxt = (range?: { start: number; end: number }) => {
    if (!activeConversation) return
    const total = messages.length
    const start = range ? Math.min(total, Math.max(1, Math.min(range.start, range.end))) : 1
    const end = range ? Math.min(total, Math.max(1, Math.max(range.start, range.end))) : total
    const selected = range ? messages.slice(start - 1, end) : messages
    const rangeLabel = range && (start > 1 || end < total) ? `\n范围：第 ${start}–${end} 条（共 ${total} 条）` : ''
    const body = selected.map((message) => `${message.role === 'user' ? phoneAuthorName(message, identity.name, activeConversation?.phone) : messageCharacterName(message)}\n${message.role === 'assistant' ? stripFilmBlocks(message.text) : message.text}`).join('\n\n--------------------\n\n')
    const participantNames = activeConversation.kind === 'group' ? (activeConversation.participantIds || []).map((id) => characters.find((item) => item.id === id)?.name).filter(Boolean).join('、') : activeCharacter.name
    const blob = new Blob([`${activeConversation.title}\n角色：${participantNames}\n用户：${identity.name}${rangeLabel}\n导出时间：${new Date().toLocaleString()}\n\n${body}`], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${activeConversation.title.replace(/[\\/:*?"<>|]/g, '_')}${rangeLabel ? `_${start}-${end}` : ''}.txt`; anchor.click(); URL.revokeObjectURL(url)
    setExportRange(null)
    setDrawer(null)
  }

  const importConversationTxt = async (file?: File) => {
    if (!file) return
    try {
      const parsed = parseConversationTxt(await file.text())
      const actorNames = Array.from(new Set([
        ...parsed.participantNames,
        ...parsed.messages.filter((message) => message.author !== parsed.userName).map((message) => message.author),
      ]))
      const found = actorNames.map((name) => characters.find((character) => character.name === name))
      const missingNames = actorNames.filter((_, index) => !found[index])
      if (missingNames.length && !window.confirm(`角色库里没有：${missingNames.join('、')}。\n要自动建空白角色卡继续导入吗？（人设留空，之后可以补）`)) throw new Error(`角色库缺少：${missingNames.join('、')}。请先导入对应角色卡。`)
      const createdCards = missingNames.map((name) => ({ ...createBlankCharacter({ name, tagline: '', description: '从对话 TXT 导入时自动建的角色，请补充人设。', greeting: '', tags: name === '旁白' ? '旁白导演' : 'TXT导入' }), libraryGroup: parsed.title }))
      if (createdCards.length) setCharacters((current) => [...current, ...createdCards])
      const resolvedParticipants = actorNames.map((name, index) => found[index] || createdCards.find((card) => card.name === name)) as Character[]
      const existingIdentity = identities.find((item) => item.name === parsed.userName)
      const importedIdentity = existingIdentity || { id: crypto.randomUUID(), name: parsed.userName, description: '从惟境对话 TXT 恢复的用户身份，请按需补充完整设定。' }
      if (!existingIdentity) setIdentities((current) => [...current, importedIdentity])
      const now = Date.now()
      const importedMessages: Message[] = parsed.messages.map((message, index) => {
        if (message.author === parsed.userName) return { id: now + index, role: 'user', text: message.text }
        const speaker = resolvedParticipants.find((character) => character.name === message.author)
        if (!speaker) throw new Error(`无法识别消息作者：${message.author}`)
        return { id: now + index, role: 'assistant', text: message.text, characterId: speaker.id }
      })
      const lead = resolvedParticipants[0]
      const isGroup = resolvedParticipants.length > 1
      const importedDirector = resolvedParticipants.find((character) => character.tags.includes('共演导演') || character.tags.includes('旁白导演'))
      const conversation: Conversation = {
        id: `txt-${now}-${Math.random().toString(36).slice(2, 8)}`,
        kind: isGroup ? 'group' : 'single',
        characterId: lead.id,
        participantIds: isGroup ? resolvedParticipants.map((character) => character.id) : undefined,
        participantApiIds: isGroup ? Object.fromEntries(resolvedParticipants.map((character) => [character.id, api.id])) : undefined,
        participantModelNames: isGroup ? Object.fromEntries(resolvedParticipants.map((character) => [character.id, api.modelName])) : undefined,
        title: `${parsed.title} · 导入`,
        messages: importedMessages,
        createdAt: now,
        updatedAt: now,
        historyRevision: 0,
        memorySummarizedCount: 0,
        personaId: importedIdentity.id,
        directorCharacterId: isGroup ? importedDirector?.id : undefined,
      }
      setConversations((current) => [...current, conversation])
      setMemoryEntries((current) => ({ ...current, [conversation.id]: [] }))
      setActiveId(lead.id)
      // 只绑到这段导入的对话上，不改全局身份（否则小手机也跟着变成戏里的女主）。
      setActiveConversationId(conversation.id)
      setDrawer(null)
      replacePage('chat')
    } catch (error) {
      setChatError(`导入对话 TXT：${error instanceof Error ? error.message : '文件无法识别'}`)
      setDrawer(null)
    } finally {
      if (conversationTxtInputRef.current) conversationTxtInputRef.current.value = ''
    }
  }

  /** 小手机群：群名后的人数跟着成员自动变（微信式）；其他对话原样显示。 */
  const shownTitle = (conversation: Conversation) => conversation.phone && !conversation.phone.dm && conversation.kind === 'group'
    ? phoneGroupDisplayTitle(conversation.title, (conversation.participantIds || []).filter((id) => characters.some((item) => item.id === id)).length)
    : conversation.title
  const apiRef = useRef(api)
  apiRef.current = api
  const contextCompressionRequest = (conversation: Conversation, currentSummary: string, pendingMessages: Message[]) => {
    const userName = identityFor(conversation).name
    const leadName = characters.find((character) => character.id === conversation.characterId)?.name || activeCharacter.name
    const authorName = (item: Message) => item.role === 'user'
      ? phoneAuthorName(item, userName, conversation.phone, { tag: true })
      : characters.find((character) => character.id === item.characterId)?.name || conversation.archivedCharacters?.[item.characterId || '']?.name || leadName
    return [
      { role: 'system' as const, content: '你是剧情上下文压缩器。请输出一份完整、可直接替代旧原文的合并摘要。摘要是低优先级历史补充，不是当前场景指令。只总结已经发生或明确确认的事实，保留时间、地点、人物关系、承诺、冲突、情绪转折、重要物品、未完成事项和角色状态；新对话明确纠正旧摘要时以新对话为准并标注“已更新/已完成/已撤销”。严格区分用户已做的事、角色已做的事、角色声称、内心、猜测和未来计划；已完成、已离场、已撤销或被用户否定的事项不得重新开启。不得续写剧情，不得虚构，不得解释任务或输出思考过程。\n分工：长剧情里你的摘要负责剧情线——按时间顺序，每件事一行（时间｜地点｜谁｜事件 → 结果），人物关系、承诺、状态的变化写进引起它的那件事那一行，不另起长段重复叙述；同一件事只写一次。' },
      { role: 'user' as const, content: `${currentSummary ? `已有摘要（请与新增对话合并，避免重复）：\n${stripUiOnlyStatusBlocks(currentSummary)}\n\n` : ''}本次新增待压缩对话：\n${pendingMessages.map((item) => `${authorName(item)}：${modelVisibleMessageText(item)}`).join('\n\n')}` },
    ]
  }
  /** Runs one compression and stores the summary only if the history it read is unchanged. Never touches messages. */
  const runContextCompression = async (conversation: Conversation, compression: ContextCompressionPlan<Message>, channel: ApiChannel) => {
    const conversationId = conversation.id
    const targetRevision = conversation.historyRevision || 0
    const hasValidSummary = Boolean(conversation.contextSummary && (conversation.contextSummaryRevision || 0) === targetRevision)
    const currentSummary = hasValidSummary ? conversation.contextSummary || '' : ''
    const controller = new AbortController()
    const runKey = `context:${conversationId}`
    contextCompressionRunningRef.current.add(conversationId)
    memoryRunsRef.current.set(runKey, controller)
    let summary = ''
    try {
      await completeChat({
        api: channel, temperature: .2, topP: 1, maxTokens: Math.min(3000, maxTokens), streaming: false,
        signal: controller.signal,
        messages: contextCompressionRequest(conversation, currentSummary, compression.pendingMessages),
        onDelta: (delta) => { summary += delta },
      })
      if (!summary.trim()) throw new Error('模型没有生成摘要')
      const started = { revision: targetRevision, previousUntil: compression.previousUntil, targetUntil: compression.targetUntil }
      if (!canApplyContextCompression(conversationsRef.current.find((item) => item.id === conversationId), started)) return false
      setConversations((current) => current.map((item) => item.id === conversationId && canApplyContextCompression(item, started)
        ? { ...item, contextSummary: summary.trim(), contextSummaryRevision: targetRevision, compressedUntil: compression.targetUntil, updatedAt: Date.now() }
        : item))
      return true
    } finally {
      contextCompressionRunningRef.current.delete(conversationId)
      if (memoryRunsRef.current.get(runKey) === controller) memoryRunsRef.current.delete(runKey)
    }
  }

  const compressOldContext = async () => {
    if (!activeConversation || compressingContext || messages.length < 16) return
    if (!api.apiKey || !api.baseUrl || !api.modelName) { setChatError('请先配置当前聊天 API，再压缩上下文。'); return }
    if (contextCompressionRunningRef.current.has(activeConversation.id)) { setChatError('后台正在整理这段对话的上下文摘要，请稍候再试。'); setDrawer(null); return }
    const targetRevision = activeConversation.historyRevision || 0
    const hasValidSummary = Boolean(activeConversation.contextSummary && (activeConversation.contextSummaryRevision || 0) === targetRevision)
    const compression = planContextCompression(messages, memoryLength, activeConversation.compressedUntil, hasValidSummary)
    if (compression.pendingMessages.length === 0) { setChatError('旧上下文已经压缩到最新，无需重复处理。'); setDrawer(null); return }
    setCompressingContext(true); setDrawer(null)
    try {
      const applied = await runContextCompression(activeConversation, compression, api)
      if (!applied) setChatError('压缩期间对话内容有改动，本次摘要未写入，原文和旧摘要都保持不变。')
    } catch (error) { setChatError(error instanceof Error ? error.message : '上下文压缩失败') }
    finally { setCompressingContext(false) }
  }

  /**
   * Background compression after a reply completes (顾祁砚's rule: 240 outstanding
   * compressible messages -> fold the older ones, keep the newest 96 verbatim).
   * Never blocks sending, never changes messages, failures keep the old summary.
   */
  const runAutoContextCompression = async (conversationId: string) => {
    const conversation = conversationsRef.current.find((item) => item.id === conversationId)
    if (!conversation) return
    const revision = conversation.historyRevision || 0
    const hasValidSummary = Boolean(conversation.contextSummary && (conversation.contextSummaryRevision || 0) === revision)
    const isCompressible = (message: Message) => !message.phoneNotice && Boolean(modelVisibleMessageText(message).trim())
    // v251：长剧情最近原文按 token 封顶后，滑出窗口、未进摘要的攒到 40 条就提前整理（边界 = 当前原文窗口起点）。
    const evictionPlan = conversation.phone || historyTokenBudget <= 0 ? null : planEvictionCompression(conversation.messages, {
      compressedUntil: conversation.compressedUntil,
      hasValidSummary,
      verbatimStart: storyHistoryWindow(conversation.messages, { compressedUntil: conversation.compressedUntil, hasSummary: hasValidSummary, memoryLength, tokenBudget: historyTokenBudget }).start,
      isCompressible,
      trigger: EVICTION_COMPRESSION_TRIGGER,
    })
    const plan = evictionPlan || planAutoContextCompression(conversation.messages, {
      compressedUntil: conversation.compressedUntil,
      hasValidSummary,
      memoryLength,
      isCompressible,
      ...(conversation.phone ? { trigger: PHONE_COMPRESSION_TRIGGER, keepRecent: PHONE_COMPRESSION_KEEP_RECENT } : {}),
    })
    const channel = apiRef.current
    if (!shouldStartAutoCompression({
      plan,
      running: contextCompressionRunningRef.current.has(conversationId),
      apiReady: isApiChannelComplete(channel),
      lastFailureAt: autoCompressionFailuresRef.current.get(conversationId),
      now: Date.now(),
    }) || !plan) return
    try {
      await runContextCompression(conversation, plan, channel)
      autoCompressionFailuresRef.current.delete(conversationId)
    } catch {
      // Silent by design: originals and the previous summary are untouched; retry after the cooldown.
      autoCompressionFailuresRef.current.set(conversationId, Date.now())
    }
  }
  const scheduleAutoContextCompression = (conversationId: string) => {
    // Let the finished reply commit to state (and conversationsRef) first.
    window.setTimeout(() => { void runAutoContextCompression(conversationId) }, 1200)
  }

  const updateChatJump = () => {
    if (scrollUiFrameRef.current !== null) return
    scrollUiFrameRef.current = window.requestAnimationFrame(() => {
      scrollUiFrameRef.current = null
      const list = messageListRef.current; if (!list) return
      const distanceToBottom = list.scrollHeight - list.scrollTop - list.clientHeight
      const next = { up: list.scrollTop > 280, down: distanceToBottom > 280 }
      rememberChatScroll()
      // Reading history with the default (newest-60) window: pin the window's first
      // row so a new reply doesn't drop the top row and shift what she is reading.
      if (distanceToBottom > 96 && chatWindowAnchors[chatScrollKey] == null && chatWindowStart > 0) {
        const anchorId = messages[chatWindowStart]?.id
        if (anchorId !== undefined) setChatWindowAnchors((current) => current[chatScrollKey] == null ? { ...current, [chatScrollKey]: anchorId } : current)
      }
      // A keyboard re-pin is our own scroll, not hers: don't flash the jump buttons for it.
      const visible = (next.up || next.down) && !keyboardScrollPin.recentlyPinned()
      // v488 同样的值不再 set：以前滚动时每一帧都换一个新对象，整个 App（连 60 条消息）跟着重画。
      setChatJump((current) => current.up === next.up && current.down === next.down && current.visible === visible ? current : { ...next, visible })
      if (chatJumpHideTimerRef.current !== null) window.clearTimeout(chatJumpHideTimerRef.current)
      if (visible) chatJumpHideTimerRef.current = window.setTimeout(() => {
        chatJumpHideTimerRef.current = null
        setChatJump((current) => ({ ...current, visible: false }))
      }, 1400)
    })
  }

  const loadEarlierChatMessages = () => {
    const list = messageListRef.current
    if (list) pendingChatPrependRef.current = { key: chatScrollKey, height: list.scrollHeight, top: list.scrollTop }
    // She is reading history now: don't let a pending "follow latest" pull her back down.
    if (pendingChatLatestScrollRef.current === chatScrollKey) pendingChatLatestScrollRef.current = null
    keyboardScrollPin.release()
    chatScrollSnapshotsRef.current.set(chatScrollKey, { top: list?.scrollTop || 0, stickToBottom: false })
    setChatWindowAnchors((current) => ({ ...current, [chatScrollKey]: earlierChatWindowAnchor(messages, chatWindowStart) }))
  }

  // ↑ goes to the top of the loaded window, where "加载更早 N 条" sits.
  const jumpChat = (edge: 'top' | 'bottom') => {
    const list = messageListRef.current; if (!list) return
    if (edge === 'bottom') scrollChatToLatest(list)
    else list.scrollTo({ top: 0, behavior: 'smooth' })
    window.requestAnimationFrame(() => rememberChatScroll())
    setChatJump((current) => ({ ...current, visible: false }))
  }

  const testConnection = async () => {
    setConnection('testing')
    setConnectionMessage('正在检查模型列表与对话接口…')
    try {
      const result = await testApiConnection(api)
      setConnection('ok')
      setConnectionMessage(result.method === 'models'
        ? '连接正常，模型列表、密钥与地址均可用'
        : '对话接口可用；此渠道不提供模型列表，请继续手动填写模型名称')
      setChatError('')
    } catch (error) {
      setConnection('error')
      setConnectionMessage(error instanceof Error ? error.message : '连接测试失败')
    }
  }

  const CharacterPortrait = ({ item, large = false }: { item: Character; large?: boolean }) => <div className={large ? 'hero-portrait' : 'character-art'}>{item.avatar ? <img src={item.avatar} alt="" /> : <><span>{item.name.slice(-1)}</span><i>✦</i></>}</div>
  const CharacterCard = ({ item }: { item: Character }) => {
    const selected = selectedCharacterIds.includes(item.id)
    return <div className={`character-card-shell${characterSelectionMode ? ' selection-mode' : ''}${selected ? ' selected' : ''}`}>
      <button className="character-card" onClick={() => characterSelectionMode ? toggleCharacterSelection(item.id) : openCharacter(item.id)}>
        <CharacterPortrait item={item} />
        <div className="character-copy"><div className="character-title"><strong>{item.name}</strong><span className={effectiveLibraryRole(item) ? `library-role-badge role-${effectiveLibraryRole(item)}` : undefined}>{effectiveLibraryRole(item) ? LIBRARY_ROLE_LABELS[effectiveLibraryRole(item) as LibraryRole] : item.id === activeId ? '最近共演' : item.cardSpecVersion ? `Card ${item.cardSpecVersion}` : '角色卡'}</span></div><p>{item.tagline}</p><small>“{item.greeting}”</small></div>
      </button>
      {characterSelectionMode
        ? <button className={`character-card-select${selected ? ' selected' : ''}`} aria-label={`${selected ? '取消选择' : '选择'}${item.name}`} aria-pressed={selected} onClick={() => toggleCharacterSelection(item.id)}>{selected ? '✓' : ''}</button>
        : <button className="character-card-more" aria-label={`管理${item.name}`} onClick={() => setCharacterMenuId(item.id)}>•••</button>}
    </div>
  }
  // 小手机群的聊天记录只在小手机里出现，不和长剧情列表混在一起。
  const inPhoneChat = Boolean(activeConversation?.phone)
  const sortedConversations = conversations.filter((item) => Boolean(item.phone) === inPhoneChat).sort((a, b) => b.updatedAt - a.updatedAt)
  const menuConversation = conversations.find((item) => item.id === conversationMenuId)
  const menuMessage = messages.find((item) => item.id === messageMenuId)
  const menuCharacter = characters.find((item) => item.id === characterMenuId)
  const groupParticipantIdsKey = activeConversation?.kind === 'group' ? (activeConversation.participantIds || []).join('|') : ''
  const groupParticipants = useMemo(() => groupParticipantIdsKey ? groupParticipantIdsKey.split('|').map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[] : [], [groupParticipantIdsKey, characters])
  // v489 这个小手机群里她的其他身份；私聊 / 主聊天没有。
  // v490 切换身份改成屏幕边上的浮动小圆点（PhoneAltFloat）；alts 按原数组引用 memo，圆点不跟着每次打字重画。
  const phoneAltsRaw = activeConversation?.phone && !activeConversation.phone.dm ? activeConversation.phone.alts : undefined
  const phoneAltsHere = useMemo(() => phoneAltsRaw ? readPhoneAlts(phoneAltsRaw) : [], [phoneAltsRaw])
  const phoneAltNow = phoneAltsHere.length ? currentPhoneAlt(activeConversation?.phone) : undefined
  const activeConversationIdForAlt = activeConversation?.id
  const pickPhoneAltHere = useCallback((altId: string | undefined) => { if (activeConversationIdForAlt) setPhoneSpeakingAs(activeConversationIdForAlt, altId) }, [activeConversationIdForAlt, setPhoneSpeakingAs])
  const groupAvatarsKey = groupParticipants.map((member) => `${member.id}:${member.avatar?.length || 0}`).join('|')
  useEffect(() => {
    // Make small avatar thumbnails as soon as a group chat opens, so the @ picker
    // never has to mount a multi-megabyte data URL while it pops up.
    if (page === 'chat') prewarmAvatarThumbnails(groupParticipants.map((member) => member.avatar))
    // groupAvatarsKey captures which avatars are in play; the array itself is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, groupAvatarsKey])
  const cardManagerBaseCharacter = activeConversation?.kind === 'group'
    ? groupParticipants.find((character) => character.id === cardManagerCharacterId) || groupParticipants[0] || activeCharacter
    : activeCharacter
  const cardManagerCharacter = activeConversation
    ? { ...cardManagerBaseCharacter, characterMemory: memoriesForConversationCharacter(activeConversation, cardManagerBaseCharacter) }
    : cardManagerBaseCharacter
  const updateCardManagerCharacter = (next: Character) => {
    const scoped = next.characterMemory || []
    setCharacters((current) => current.map((character) => character.id === next.id
      ? { ...preserveLibraryPlacement(next, character), characterMemory: activeConversation ? character.characterMemory || [] : scoped }
      : character))
    if (activeConversation) setConversations((current) => current.map((conversation) => conversation.id === activeConversation.id
      ? setConversationCharacterMemories(conversation, next.id, scoped)
      : conversation))
  }
  const cardManagerGroupProps = activeConversation?.kind === 'group'
    ? { groupCharacters: groupParticipants, onSelectCharacter: setCardManagerCharacterId }
    : {}
  const resolveMessageCharacter = (message: Message) => characterForMessage(message)
  const filteredCharacters = characters.filter((item) => {
    if (item.creator === '惟境内置导演模板') return false
    const query = characterQuery.trim().toLocaleLowerCase()
    return !query || [item.name, item.tagline, item.creator, ...item.tags].some((value) => value.toLocaleLowerCase().includes(query))
  })
  const allFilteredCharactersSelected = filteredCharacters.length > 0 && filteredCharacters.every((item) => selectedCharacterIds.includes(item.id))
  const toggleAllFilteredCharacters = () => {
    const filteredIds = new Set(filteredCharacters.map((item) => item.id))
    setSelectedCharacterIds((current) => allFilteredCharactersSelected
      ? current.filter((id) => !filteredIds.has(id))
      : [...new Set([...current, ...filteredIds])])
  }
  const isGenerating = Boolean(activeConversation && generatingIds.includes(activeConversation.id))
  // v414 小手机：他们在回时她写了字 / 放了图 → 键是「发送」（先收住这一轮再发）；空着才是停止。
  const showStop = isGenerating && !(activeConversation?.phone && (draft.trim() || pendingImages.length))
  // 拍一拍：双击角色头像（像微信）。
  const patAvatar = (characterId: string, name: string) => {
    const now = Date.now()
    const last = patTapRef.current
    if (!last || last.id !== characterId || now - last.at > 400) { patTapRef.current = { id: characterId, at: now }; return }
    patTapRef.current = null
    patNow(name)
  }
  // 心声卡上的「拍一拍」：点一下就拍（v412 起它走的是双击判断，单点一次拍不出去）。
  const patNow = (name: string) => {
    if (isGenerating) return
    // v495 群里正用「其他身份」说话：拍一拍也署身份名（不然灰字和给模型的都是「周惟惟 拍了拍」，身份露馅）。
    const live = activeConversation && (conversationsRef.current.find((item) => item.id === activeConversation.id) || activeConversation)
    const sender = phoneCardSender(live?.phone, identityFor(activeConversation).name)
    void sendMessage(userPatText(sender.name, name), undefined, undefined, undefined, undefined, sender.alt ? phoneAltMessageFields(sender.alt) : undefined)
  }
  // v496 迁移清理：v495 之前撤回的红包，红包本身没跟着收回。App 启动扫全部小手机聊天，之后每次进小手机聊天再扫这一个。
  const recallSweepConversationId = page === 'chat' && activeConversation?.phone ? activeConversation.id : ''
  const recallSweepAllDone = useRef(false)
  useEffect(() => {
    const all = conversationsRef.current.filter((item) => item.phone)
    const scope = recallSweepConversationId && recallSweepAllDone.current ? all.filter((item) => item.id === recallSweepConversationId) : all
    const swept = sweepRecalledRedPackets(readRedPackets(), scope)
    recallSweepAllDone.current = true
    if (swept.changed) writeRedPackets(swept.list)
  }, [recallSweepConversationId])
  // v418 打开群聊就看禁言到没到期；开着的时候到点自动收掉（留一行「…的禁言已到期」）。
  const muteConversationId = page === 'chat' && activeConversation?.phone && !activeConversation.phone.dm ? activeConversation.id : ''
  const muteNextExpiry = muteConversationId ? nextMuteExpiry(activeConversation?.phone?.mutes) : null
  useEffect(() => {
    if (!muteConversationId) return
    sweepPhoneMuteExpiry(muteConversationId)
    if (muteNextExpiry === null) return
    const timer = window.setTimeout(() => { sweepPhoneMuteExpiry(muteConversationId) }, Math.min(2_000_000_000, Math.max(500, muteNextExpiry - Date.now() + 300)))
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muteConversationId, muteNextExpiry])
  // v419 留置区：App 开着时每 30 秒看一眼谁满 5 分钟了（叫醒按存下来的时间算，关着的时间不补叫，打开时每人只补一次）。
  useEffect(() => {
    const tick = () => kickWakeLatest.current()
    const first = window.setTimeout(tick, 4000)
    const timer = window.setInterval(tick, 30_000)
    const onVisible = () => { if (document.visibilityState === 'visible') tick() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [])
  const sendRedPacket = (total: number, count: number, note: string) => {
    const conversation = activeConversation
    setRedPacketSheetOpen(false)
    if (!conversation?.phone) return
    // v495 群里正用「其他身份」说话：红包以身份名义发（名字 / 头像 / 给模型的署名都是身份的；钱包照旧是她本人的，不进提示词）。
    const live = conversationsRef.current.find((item) => item.id === conversation.id) || conversation
    const sender = phoneCardSender(live.phone, identityFor(live).name)
    const packet = createRedPacket({ conversationId: conversation.id, fromId: sender.alt ? sender.alt.id : 'user', fromName: sender.name, total, count, note, at: Date.now() })
    writeRedPackets([...readRedPackets(), packet])
    // v445：红包先放进聊天，不马上让他们回；她接着打字发出去时，他们连红包带那句话一起看、再来抢。
    const packetMessage: Message = { id: nextMessageId(conversation.messages), role: 'user', text: redPacketText(packet), ...sender.fields }
    setConversations((list) => list.map((item) => item.id === conversation.id ? { ...item, messages: [...item.messages, packetMessage], updatedAt: Date.now() } : item))
  }
  const playPhoneGame = async (conversation: Conversation, kind: PhoneGameKind, players: GamePlayer[], truthMode: TruthMode, customTask = '', previous?: PhoneGameRound) => {
    if (!conversation.phone || conversation.phone.dm || generatingIds.includes(conversation.id) || phoneGameSending.current) return
    const liveIds = conversation.participantIds || []
    const livePlayers = players.filter((player) => player.id === 'user' || liveIds.includes(player.id))
    if (livePlayers.length < 2 || !livePlayers.some((player) => player.id !== 'user')) { setChatError('至少选择两位当前在群里的参与者'); return }
    phoneGameSending.current = true
    try {
      const round = nextPhoneGame({ kind, players: livePlayers, truthMode, customTask, previous })
      setPhoneGamesId(null)
      await sendMessage(phoneGameText(round), conversation.messages, conversation, round)
    } catch (error) { setChatError(error instanceof Error ? error.message : '小游戏发起失败') }
    finally { phoneGameSending.current = false }
  }
  // v408：打开群聊时，闲置超过 2 小时的游戏直接收起（不发「已结束」小字，只是不再算进行中）。
  const staleGameConversationId = activeConversation?.phone && !activeConversation.phone.dm && activeConversation.phone.game && !isPhoneGameLive(activeConversation.phone.game, activeConversation.messages) && !isGenerating ? activeConversation.id : ''
  useEffect(() => {
    if (!staleGameConversationId) return
    setConversations((list) => list.map((item) => item.id === staleGameConversationId && item.phone?.game && !isPhoneGameLive(item.phone.game, item.messages) ? { ...item, phone: { ...item.phone, game: undefined } } : item))
  }, [staleGameConversationId])
  const endPhoneGame = () => {
    const conversation = activeConversation
    if (!conversation?.phone?.game || isGenerating) return
    const notice: Message = { id: nextMessageId(conversation.messages), role: 'user', text: '🎲 本场小游戏已结束，接下来自由聊天。' }
    setConversations((list) => list.map((item) => item.id === conversation.id && item.phone ? { ...item, phone: { ...item.phone, game: undefined }, messages: [...item.messages, notice], updatedAt: Date.now() } : item))
  }
  // ───── v468 锄大地（大老二）：牌局纯本地裁判，群友出牌是 bigTwo.ts 里的 bot；只在关键时刻叫一两个人说话。 ─────
  const bigTwoOf = (conversationId: string) => readBigTwo(conversationsRef.current.find((item) => item.id === conversationId)?.phone?.bigTwo)
  const dropBigTwo = (conversationId: string) => patchPhoneConversation(conversationId, (item) => { const { bigTwo: _old, ...phone } = item.phone!; void _old; return { ...item, phone } })
  /** 群里正在回就等一会儿再做（灰字不被这一轮的写回盖掉）。最多等 2 分钟。 */
  const whenPhoneIdle = (conversationId: string, run: () => void, tries = 150) => {
    if (!phoneConversationBusy(conversationId) && !bigTwoTalkingRef.current.has(conversationId)) { run(); return }
    if (tries > 0) window.setTimeout(() => whenPhoneIdle(conversationId, run, tries - 1), 800)
  }
  /** 开局 / 战报 / 散局的灰字（也进群友们的聊天记录）。 */
  const postBigTwoLine = (conversationId: string, kind: 'start' | 'end' | 'quit' | 'settle', game: BigTwoState) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    if (!live?.phone) return
    const texts = bigTwoTexts(kind, game, identityFor(live).name)
    patchPhoneConversation(conversationId, (item) => ({ ...item, messages: [...item.messages, { id: nextMessageId(item.messages), role: 'assistant', text: texts.text, phoneNotice: true, phoneMute: { kind: kind === 'start' ? 'bigtwo-start' : 'bigtwo-end', targetId: '', targetName: '', history: texts.history } }] }))
  }
  /** 叫一两个群友就着牌局说句话（群里正在回 / 已经在说就算了）。 */
  const bigTwoTalk = (conversationId: string, moment: BigTwoMoment) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const game = readBigTwo(live?.phone?.bigTwo)
    if (!live?.phone || live.phone.dm || !game || bigTwoTalkingRef.current.has(conversationId) || phoneConversationBusy(conversationId)) return
    const liveIds = (live.participantIds || []).filter((id) => !isPhoneMuted(live.phone!.mutes, id, Date.now()) && !isPhoneHeld(live.phone!.holding, id))
    const order = bigTwoSpeakers(game, moment, liveIds)
    if (!order.length) return
    patchPhoneConversation(conversationId, (item) => { const now = readBigTwo(item.phone?.bigTwo); return now && now.id === game.id ? { ...item, phone: { ...item.phone!, bigTwo: { ...now, talkAt: now.plays } } } : item })
    bigTwoTalkingRef.current.add(conversationId)
    bigTwoMomentRef.current = { conversationId, moment }
    const fresh = conversationsRef.current.find((item) => item.id === conversationId)!
    void runPhoneTurn(fresh, fresh.messages, { continueWithoutUser: true, order }).catch((error) => setChatError(error instanceof Error ? error.message : '回复失败')).finally(() => {
      bigTwoTalkingRef.current.delete(conversationId)
      if (bigTwoMomentRef.current?.conversationId === conversationId) bigTwoMomentRef.current = null
    })
  }
  /** 改牌局（她出牌 / 群友出牌），该说话时叫人；打完那下等群里空了，先贴战报再叫人。 */
  const updateBigTwo = (conversationId: string, step: (game: BigTwoState) => BigTwoState) => {
    const before = bigTwoOf(conversationId)
    if (!before) return
    const after = step(before)
    if (after === before) return
    patchPhoneConversation(conversationId, (item) => readBigTwo(item.phone?.bigTwo)?.id === before.id ? { ...item, phone: { ...item.phone!, bigTwo: after } } : item)
    const moment = bigTwoMoment(before, after)
    if (moment?.kind === 'end') {
      // v471 先贴战报；金币等赢家出惩罚、输家二选一后再记（settleBigTwo）
      whenPhoneIdle(conversationId, () => postBigTwoLine(conversationId, 'end', after))
      if (after.winner !== 0) void askBigTwoPenalty(conversationId)
      return
    }
    if (moment) bigTwoTalk(conversationId, moment)
  }
  /** v471 换掉存档里这一局（同一局才换）；惩罚、选择都齐了就记账、贴结算、叫人说话。 */
  const settleBigTwo = (conversationId: string, gameId: string, step: (game: BigTwoState) => BigTwoState) => {
    const before = bigTwoOf(conversationId)
    if (!before || before.id !== gameId || before.settled) return
    let next = step(before)
    if (next === before) return
    const ready = bigTwoReady(next)
    if (ready) next = { ...next, settled: true, settledAt: Date.now() }
    patchPhoneConversation(conversationId, (item) => readBigTwo(item.phone?.bigTwo)?.id === gameId ? { ...item, phone: { ...item.phone!, bigTwo: next } } : item)
    if (!ready) return
    const scores = bigTwoSettleScores(next)
    let points = readPoints()
    next.seats.forEach((seat, index) => { if (scores[index]) points = addPoints(points, index === 0 ? 'user' : seat.id, scores[index], `锄大地${scores[index] > 0 ? '赢' : '输'}`, Date.now()) })
    writePoints(points)
    const done = next
    whenPhoneIdle(conversationId, () => { postBigTwoLine(conversationId, 'settle', done); bigTwoTalk(conversationId, { kind: 'settle', seat: done.winner! }) })
  }
  const bigTwoPenaltyAsking = useRef(new Set<string>())
  /** v471 群友赢了：让赢家（用他自己的渠道）想一个惩罚；没配好 / 失败就从题库抽。 */
  const askBigTwoPenalty = async (conversationId: string) => {
    const game = bigTwoOf(conversationId)
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    if (!game || !live?.phone || game.winner === undefined || game.winner === 0 || game.penalty !== undefined || bigTwoPenaltyAsking.current.has(game.id)) return
    bigTwoPenaltyAsking.current.add(game.id)
    const winnerSeat = game.seats[game.winner]
    const who = characters.find((item) => item.id === winnerSeat.id)
    const userName = identityFor(live).name
    const losers = game.seats.map((seat, index) => index === game.winner ? '' : index === 0 ? userName : seat.name).filter(Boolean)
    let penalty = ''
    try {
      const channel = conversationApiFor(live, winnerSeat.id, api)
      if (who && isApiChannelComplete(channel)) {
        const recent = live.messages.slice(-12).map((message) => `${message.role === 'user' ? phoneAuthorName(message, userName, live.phone) : messageCharacterName(message, live)}：${(message.text || '').slice(0, 80)}`).join('\n')
        const persona = [who.description, who.personality].filter(Boolean).join('\n').slice(0, 1500)
        let output = ''
        await completeChat({ api: channel, temperature: 0.9, topP, maxTokens: 600, streaming: false, timeoutMs: 45_000, signal: new AbortController().signal, onDelta: (delta) => { output += delta }, messages: [
          { role: 'system', content: `你是${who.name}。${persona ? `\n人设：\n${persona}` : ''}\n你们在群里打锄大地，你赢了。输家是：${losers.join('、')}。按规矩你给输家出一个惩罚（输家可以选择照做，或者按剩牌扣分）。` },
          { role: 'user', content: `最近群聊：\n${recent || '（无）'}\n\n用你的口吻出一个惩罚：要在群聊里就能做到（发语音、说真心话、叫称呼、夸人、发自拍描述等），有你的性格，别太过分。只输出惩罚内容本身，一句话，不超过 40 字，不要引号、不要解释。` },
        ] })
        penalty = output.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().split('\n').map((line) => line.trim()).find(Boolean)?.replace(/^[「『“"']+|[」』”"']+$/g, '').replace(/^惩罚[:：]\s*/, '').slice(0, 80) || ''
      }
    } catch { penalty = '' }
    bigTwoPenaltyAsking.current.delete(game.id)
    settleBigTwo(conversationId, game.id, (state) => bigTwoSetPenalty(state, penalty || randomBigTwoPenalty()))
  }
  /** 她赢了出惩罚（空 = 不罚直接扣分）。 */
  const setBigTwoPenalty = (conversationId: string, text: string) => { const game = bigTwoOf(conversationId); if (game && game.winner === 0) settleBigTwo(conversationId, game.id, (state) => bigTwoSetPenalty(state, text)) }
  /** 她输了二选一。 */
  const chooseBigTwo = (conversationId: string, choice: BigTwoChoice) => { const game = bigTwoOf(conversationId); if (game) settleBigTwo(conversationId, game.id, (state) => bigTwoChoose(state, choice)) }
  const playBigTwoCards = (conversationId: string, cards: number[]) => {
    const game = bigTwoOf(conversationId)
    if (!game) return '这桌已经散了'
    const error = checkBigTwoPlay(game, 0, cards)
    if (error) return error
    updateBigTwo(conversationId, (state) => applyBigTwoPlay(state, 0, cards))
    return null
  }
  const passBigTwo = (conversationId: string) => {
    const game = bigTwoOf(conversationId)
    if (!game) return '这桌已经散了'
    const error = checkBigTwoPass(game, 0)
    if (error) return error
    updateBigTwo(conversationId, (state) => applyBigTwoPass(state, 0))
    return null
  }
  const startBigTwo = (conversationId: string, ids: string[]) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    if (!live?.phone || live.phone.dm) return
    if (readBigTwo(live.phone.bigTwo)) { setBigTwoSetupId(null); setBigTwoViewId(conversationId); return }
    const picked = ids.filter((id) => (live.participantIds || []).includes(id)).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))
    if (picked.length !== 3) { flashPhoneToast('要挑 3 个还在群里的群友'); setBigTwoSetupId(conversationId); return }
    const game = dealBigTwo([{ id: 'user', name: identityFor(live).name }, ...picked.map((item) => ({ id: item.id, name: item.name }))])
    patchPhoneConversation(conversationId, (item) => ({ ...item, phone: { ...item.phone!, bigTwo: game } }))
    setBigTwoSetupId(null)
    setBigTwoViewId(conversationId)
    whenPhoneIdle(conversationId, () => { postBigTwoLine(conversationId, 'start', game); bigTwoTalk(conversationId, { kind: 'start', seat: game.turn }) })
  }
  const quitBigTwo = (conversationId: string) => {
    const game = bigTwoOf(conversationId)
    setBigTwoViewId(null)
    if (!game) return
    dropBigTwo(conversationId)
    if (game.winner === undefined) whenPhoneIdle(conversationId, () => postBigTwoLine(conversationId, 'quit', game))
  }
  const againBigTwo = (conversationId: string) => {
    const game = bigTwoOf(conversationId)
    if (!game) return
    dropBigTwo(conversationId)
    startBigTwo(conversationId, game.seats.slice(1).map((seat) => seat.id))
  }
  const activeBigTwo = page === 'chat' && activeConversation?.phone && !activeConversation.phone.dm ? readBigTwo(activeConversation.phone.bigTwo) : undefined
  /** v478 面板里的群聊小窗：最近 8 句（不含灰字）。 */
  const gameChatLines = (conversation: Conversation | undefined) => conversation ? conversation.messages.filter((message) => !message.phoneNotice && (message.text?.trim() || message.sticker)).slice(-8).map((message) => ({ id: message.id, mine: message.role === 'user', name: message.role === 'user' ? phoneAuthorName(message, identityFor(conversation).name, conversation.phone) : messageCharacterName(message, conversation), text: message.sticker ? '[表情]' : (message.role === 'assistant' ? cleanPhoneOutput(message.text) : message.text).replace(/\s+/g, ' ').slice(0, 120) })).filter((line) => line.text) : []
  const bigTwoPenaltyKey = activeBigTwo && activeConversation && activeBigTwo.winner !== undefined && activeBigTwo.winner !== 0 && activeBigTwo.penalty === undefined ? `${activeConversation.id}|${activeBigTwo.id}` : ''
  useEffect(() => {
    if (!bigTwoPenaltyKey) return
    const timer = window.setTimeout(() => void askBigTwoPenalty(bigTwoPenaltyKey.split('|')[0]), 1500)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bigTwoPenaltyKey])
  const bigTwoBotKey = activeBigTwo && activeBigTwo.winner === undefined && activeBigTwo.turn !== 0 ? `${activeBigTwo.id}#${activeBigTwo.plays}` : ''
  /** 轮到群友：停一下（像在想）再出。只在她开着这个群时走（离开就停在那里，回来接着打）。 */
  bigTwoBotLatest.current = () => {
    const conversationId = activeConversation?.id
    const game = conversationId ? bigTwoOf(conversationId) : undefined
    if (!conversationId || !game || game.winner !== undefined || game.turn === 0) return
    const seat = game.turn
    const move = bigTwoBotMove(game, seat)
    updateBigTwo(conversationId, (state) => state.turn !== seat || state.id !== game.id ? state : move ? applyBigTwoPlay(state, seat, move) : applyBigTwoPass(state, seat))
  }
  useEffect(() => {
    if (!bigTwoBotKey) return
    const timer = window.setTimeout(() => bigTwoBotLatest.current(), 900 + Math.floor(Math.random() * 800))
    return () => window.clearTimeout(timer)
  }, [bigTwoBotKey])
  // ───── v473 谁是卧底：发词、计票、胜负纯本地（undercover.ts）；群友描述 = 只叫他说一句（runPhoneTurn），投票 = 各自渠道一次性调用。 ─────
  const undercoverOf = (conversationId: string) => readUndercover(conversationsRef.current.find((item) => item.id === conversationId)?.phone?.undercover)
  const dropUndercover = (conversationId: string) => patchPhoneConversation(conversationId, (item) => { const { undercover: _old, ...phone } = item.phone!; void _old; return { ...item, phone } })
  const undercoverIdle = (conversationId: string) => !phoneConversationBusy(conversationId) && !undercoverTalkingRef.current.has(conversationId) && !bigTwoTalkingRef.current.has(conversationId)
  /** 群里正在回 / 有人在描述就等一会儿再做。最多等 2 分钟。 */
  const whenUndercoverIdle = (conversationId: string, run: () => void, tries = 150) => {
    if (undercoverIdle(conversationId)) { run(); return }
    if (tries > 0) window.setTimeout(() => whenUndercoverIdle(conversationId, run, tries - 1), 800)
  }
  /** 灰字（也进群友们的聊天记录；只写公开信息，结束才公布词）。 */
  const postUndercoverLine = (conversationId: string, texts: { text: string; history: string }, kind: 'undercover-start' | 'undercover-end') => {
    patchPhoneConversation(conversationId, (item) => ({ ...item, messages: [...item.messages, { id: nextMessageId(item.messages), role: 'assistant', text: texts.text, phoneNotice: true, phoneMute: { kind, targetId: '', targetName: '', history: texts.history } }] }))
    requestChatLatestScroll(conversationId)
  }
  /** 换掉存档里这一局（同一局才换）；开票出了结果就贴灰字，结束就记账、叫人说话。 */
  const updateUndercover = (conversationId: string, gameId: string, step: (game: UndercoverState) => UndercoverState) => {
    const before = undercoverOf(conversationId)
    if (!before || before.id !== gameId) return
    const after = step(before)
    if (after === before) return
    patchPhoneConversation(conversationId, (item) => readUndercover(item.phone?.undercover)?.id === gameId ? { ...item, phone: { ...item.phone!, undercover: after } } : item)
    if (after.events.length <= before.events.length) return
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const userName = identityFor(live).name
    const event = after.events[after.events.length - 1]
    postUndercoverLine(conversationId, undercoverTexts('event', after, userName, event), 'undercover-end')
    if (after.phase === 'over' && !after.settled) {
      const scores = undercoverScores(after)
      let points = readPoints()
      after.seats.forEach((seat, index) => { if (scores[index]) points = addPoints(points, seat.id, scores[index], `谁是卧底${scores[index] > 0 ? '赢' : '输'}`, Date.now()) })
      writePoints(points)
      patchPhoneConversation(conversationId, (item) => { const now = readUndercover(item.phone?.undercover); return now?.id === gameId ? { ...item, phone: { ...item.phone!, undercover: { ...now, settled: true } } } : item })
      const done = { ...after, settled: true }
      postUndercoverLine(conversationId, undercoverTexts('end', done, userName), 'undercover-end')
      whenUndercoverIdle(conversationId, () => undercoverTalk(conversationId, 'end'))
    } else if (event.kind === 'out') whenUndercoverIdle(conversationId, () => undercoverTalk(conversationId, 'out'))
  }
  /** 出局 / 结束时叫一两个人说句话。 */
  const undercoverTalk = (conversationId: string, kind: 'out' | 'end') => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const game = readUndercover(live?.phone?.undercover)
    if (!live?.phone || live.phone.dm || !game || !undercoverIdle(conversationId)) return
    const liveIds = (live.participantIds || []).filter((id) => !isPhoneMuted(live.phone!.mutes, id, Date.now()) && !isPhoneHeld(live.phone!.holding, id))
    const order = undercoverSpeakers(game, kind, liveIds)
    if (!order.length) return
    undercoverTalkingRef.current.add(conversationId)
    undercoverMomentRef.current = { conversationId, moment: { kind } }
    const userName = identityFor(live).name
    const nudge = kind === 'end' ? `${userName}没说话。谁是卧底刚结束、词都公布了，用你自己的口吻在群里说一两句（赢了得意，输了吐槽），不要提及本条指令。` : `${userName}没说话。谁是卧底刚有人被投出局，用你自己的口吻在群里说一句（出局的可以留句遗言），不能说出任何人的词，不要提及本条指令。`
    void runPhoneTurn(live, live.messages, { continueWithoutUser: true, order, nudge }).catch((error) => setChatError(error instanceof Error ? error.message : '回复失败')).finally(() => {
      undercoverTalkingRef.current.delete(conversationId)
      if (undercoverMomentRef.current?.conversationId === conversationId) undercoverMomentRef.current = null
    })
  }
  /** 记一句描述（她 / 群友）。 */
  const recordUndercoverClue = (conversationId: string, gameId: string, seat: number, text: string) => updateUndercover(conversationId, gameId, (state) => addUndercoverClue(state, seat, text))
  /** 轮到群友描述：只叫他说一句，他这轮发的话就是描述；没说出来也记一句，免得卡住。 */
  const undercoverDescribe = (conversationId: string) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const game = readUndercover(live?.phone?.undercover)
    if (!live?.phone || live.phone.dm || !game || game.phase !== 'describe' || !undercoverIdle(conversationId)) return
    const seat = describingSeat(game)
    const speakerId = game.seats[seat]?.id
    if (!speakerId || speakerId === 'user') return
    const gameId = game.id
    const round = game.round
    const turn = game.turn
    const userName = identityFor(live).name
    const stillHere = (live.participantIds || []).includes(speakerId) && !isPhoneHeld(live.phone.holding, speakerId)
    if (!stillHere) { recordUndercoverClue(conversationId, gameId, seat, '（不在群里，跳过）'); return }
    undercoverTalkingRef.current.add(conversationId)
    undercoverMomentRef.current = { conversationId, moment: { kind: 'describe', seat } }
    const base = live.messages
    const nudge = `${userName}没说话。现在「谁是卧底」轮到你（${game.seats[seat].name}）描述：只发一句话描述你的词（20 字以内），不能说出词本身，不要替别人说，不要提及本条指令。`
    let said = ''
    void runPhoneTurn(live, base, { continueWithoutUser: true, order: [speakerId], nudge }).then((result) => {
      said = result.slice(base.length).filter((message) => message.role === 'assistant' && !message.phoneNotice && message.characterId === speakerId).map((message) => cleanPhoneOutput(message.text || '').replace(/\[[^\]]{1,20}\]/g, ' ').trim()).filter(Boolean).join('，')
    }).catch((error) => setChatError(error instanceof Error ? error.message : '回复失败')).finally(() => {
      undercoverTalkingRef.current.delete(conversationId)
      if (undercoverMomentRef.current?.conversationId === conversationId) undercoverMomentRef.current = null
      const now = undercoverOf(conversationId)
      if (now?.id === gameId && now.round === round && now.turn === turn && describingSeat(now) === seat) recordUndercoverClue(conversationId, gameId, seat, said || '（没说出来）')
    })
  }
  /** 投票阶段：还没投的群友各自用自己的渠道投一票（解析不出就随机投）。 */
  const askUndercoverVotes = (conversationId: string) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    const game = readUndercover(live?.phone?.undercover)
    if (!live?.phone || !game || game.phase !== 'vote') return
    const key = `${game.id}|${game.round}|${game.retry ? 1 : 0}`
    if (undercoverVotingRef.current.has(key)) return
    const pending = undercoverVoters(game).filter((seat) => game.seats[seat].id !== 'user' && !undercoverHasVoted(game, seat))
    if (!pending.length) return
    undercoverVotingRef.current.add(key)
    const userName = identityFor(live).name
    const nameAt = (seat: number) => game.seats[seat].id === 'user' ? userName : game.seats[seat].name
    void Promise.all(pending.map(async (seat) => {
      const id = game.seats[seat].id
      const who = characters.find((item) => item.id === id)
      const candidates = undercoverCandidates(game, seat).map((item) => ({ seat: item, name: nameAt(item) }))
      let picked: { seat: number; reason: string } | null = null
      try {
        const channel = conversationApiFor(live, id, api)
        if (who && isApiChannelComplete(channel)) {
          const prompt = buildUndercoverVotePrompt(game, seat, userName)
          const persona = [who.description, who.personality].filter(Boolean).join('\n').slice(0, 1200)
          let output = ''
          await completeChat({ api: channel, temperature: 0.8, topP, maxTokens: 400, streaming: false, timeoutMs: 45_000, signal: new AbortController().signal, onDelta: (delta) => { output += delta }, messages: [
            { role: 'system', content: `你是${who.name}。${persona ? `\n人设：\n${persona}` : ''}\n${prompt.system}` },
            { role: 'user', content: prompt.user },
          ] })
          picked = parseUndercoverVote(output, candidates)
        }
      } catch { picked = null }
      const to = picked ? picked.seat : randomUndercoverVote(game, seat)
      updateUndercover(conversationId, game.id, (state) => castUndercoverVote(state, seat, to, picked?.reason || ''))
    })).finally(() => undercoverVotingRef.current.delete(key))
  }
  /** 她在面板上投票。 */
  const voteUndercover = (conversationId: string, target: number) => {
    const game = undercoverOf(conversationId)
    if (!game) return
    const me = undercoverUserSeat(game)
    if (me < 0) return
    updateUndercover(conversationId, game.id, (state) => castUndercoverVote(state, me, target))
  }
  const startUndercover = (conversationId: string, ids: string[], withMe: boolean) => {
    const live = conversationsRef.current.find((item) => item.id === conversationId)
    if (!live?.phone || live.phone.dm) return
    if (readUndercover(live.phone.undercover)) { setUndercoverSetupId(null); setUndercoverViewId(conversationId); return }
    if (readBigTwo(live.phone.bigTwo)) { flashPhoneToast('锄大地还没散局，先散了再开'); setUndercoverSetupId(null); return }
    const picked = ids.filter((id) => (live.participantIds || []).includes(id) && !isPhoneHeld(live.phone!.holding, id)).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))
    const total = picked.length + (withMe ? 1 : 0)
    if (picked.length < 3 || picked.length > 7 || total < 4 || total > 8) { flashPhoneToast('要挑 3–7 个还在群里的群友，总共 4–8 人'); setUndercoverSetupId(conversationId); return }
    const game = dealUndercover([...(withMe ? [{ id: 'user', name: identityFor(live).name }] : []), ...picked.map((item) => ({ id: item.id, name: item.name }))])
    patchPhoneConversation(conversationId, (item) => ({ ...item, phone: { ...item.phone!, undercover: game } }))
    setUndercoverSetupId(null)
    setUndercoverViewId(conversationId)
    whenUndercoverIdle(conversationId, () => postUndercoverLine(conversationId, undercoverTexts('start', game, identityFor(live).name), 'undercover-start'))
  }
  const quitUndercover = (conversationId: string) => {
    const game = undercoverOf(conversationId)
    setUndercoverViewId(null)
    if (!game) return
    dropUndercover(conversationId)
    if (game.phase !== 'over') whenUndercoverIdle(conversationId, () => postUndercoverLine(conversationId, undercoverTexts('quit', game, identityFor(conversationsRef.current.find((item) => item.id === conversationId)).name), 'undercover-end'))
  }
  const againUndercover = (conversationId: string) => {
    const game = undercoverOf(conversationId)
    if (!game) return
    dropUndercover(conversationId)
    startUndercover(conversationId, game.seats.filter((seat) => seat.id !== 'user').map((seat) => seat.id), undercoverUserSeat(game) >= 0)
  }
  const activeUndercover = page === 'chat' && activeConversation?.phone && !activeConversation.phone.dm ? readUndercover(activeConversation.phone.undercover) : undefined
  /** 推进：轮到群友描述就叫他；投票阶段问还没投的群友。只在她开着这个群时走（离开就停在那里，回来接着玩）。 */
  undercoverDriveLatest.current = () => {
    const conversationId = activeConversation?.id
    const game = conversationId ? undercoverOf(conversationId) : undefined
    if (!conversationId || !game || game.phase === 'over') return
    if (game.phase === 'vote') { askUndercoverVotes(conversationId); return }
    const seat = describingSeat(game)
    if (seat < 0 || game.seats[seat]?.id === 'user') return
    whenUndercoverIdle(conversationId, () => {
      const now = undercoverOf(conversationId)
      if (now?.id === game.id && now.round === game.round && now.turn === game.turn && now.phase === 'describe') undercoverDescribe(conversationId)
    })
  }
  const undercoverDriveKey = activeUndercover && activeUndercover.phase !== 'over' ? `${activeUndercover.id}#${activeUndercover.round}#${activeUndercover.phase}#${activeUndercover.retry ? 1 : 0}#${activeUndercover.turn}` : ''
  useEffect(() => {
    if (!undercoverDriveKey) return
    const timer = window.setTimeout(() => undercoverDriveLatest.current(), 1000 + Math.floor(Math.random() * 1000))
    return () => window.clearTimeout(timer)
  }, [undercoverDriveKey])
  const sendTransfer = (toId: string, amount: number, note: string) => {
    const conversation = activeConversation
    setTransferSheetOpen(false)
    const target = characters.find((item) => item.id === toId)
    if (!conversation?.phone || !target) return
    // v495 用「其他身份」时以身份名义转（钱照旧从她本人那边出，不进提示词）。
    const live = conversationsRef.current.find((item) => item.id === conversation.id) || conversation
    const sender = phoneCardSender(live.phone, identityFor(live).name)
    const fromName = sender.name
    writePoints(addPoints(readPoints(), target.id, amount, `${fromName}转账${note ? `：${note}` : ''}`, Date.now()))
    // 群里 @ 一下让他先接话（@ 会在显示时去掉，转给谁写在转账那行里）。
    // v446：转账也先放进聊天，等她下一句话发出去再一起回。
    const transferMessage: Message = { id: nextMessageId(conversation.messages), role: 'user', text: `${conversation.phone.dm ? '' : `@${target.name} `}${transferText(fromName, target.name, amount, note)}`, ...sender.fields }
    setConversations((list) => list.map((item) => item.id === conversation.id ? { ...item, messages: [...item.messages, transferMessage], updatedAt: Date.now() } : item))
  }
  /** v474 她给他点外卖：从她（'user'）的金币扣（不够就赊账），作为她的一条消息（外卖卡片）发出，然后照常让他回。 */
  const sendTakeout = (input: TakeoutSendInput) => {
    const conversation = activeConversation
    setTakeoutSheetOpen(false)
    const target = characters.find((item) => item.id === input.toId)
    if (!conversation?.phone || !target) return
    const live = conversationsRef.current.find((item) => item.id === conversation.id) || conversation
    if (!live.phone?.dm && readUndercover(live.phone?.undercover)?.phase && readUndercover(live.phone?.undercover)?.phase !== 'over') { flashPhoneToast('谁是卧底进行中，玩完再点外卖'); return }
    const sender = phoneCardSender(live.phone, identityFor(live).name)   // v495 用「其他身份」时以身份名义点（扣的还是她的金币）
    const fromName = sender.name
    const now = Date.now()
    const charged = chargeTakeout(readPoints(), 'user', input.total, `给${target.name}点外卖：${input.shop}`, now)
    writePoints(charged.points)
    const order = createTakeout({ shop: input.shop, items: input.items, total: input.total, note: input.note, fromId: 'user', fromName, toId: target.id, toName: target.name, at: now })   // v476 她无限量，不标赊账
    void sendMessage(userTakeoutText(order, Boolean(live.phone?.dm)), live.messages, live, undefined, undefined, { takeout: order, ...sender.fields }).catch(() => undefined)
  }
  /** v474 他点给她的外卖送到了：她点「收到啦」→ 卡片记已签收，发一句「外卖到啦，谢谢～」并让他回。 */
  /** v481 群投票：她发起 → 群友各自用自己的渠道投一票（附理由），她点卡片投自己的。 */
  const updatePoll = (conversationId: string, messageId: number, step: (poll: PhonePoll) => PhonePoll) => patchPhoneConversation(conversationId, (item) => ({ ...item, messages: item.messages.map((message) => message.id === messageId && message.poll ? { ...message, poll: step(message.poll) } : message) }))
  const sendPoll = (question: string, options: string[]) => {
    const live = activeConversation && conversationsRef.current.find((item) => item.id === activeConversation.id)
    setPollSheetOpen(false)
    if (!live?.phone || live.phone.dm) return
    const mates = (live.participantIds || []).filter((id) => !isPhoneHeld(live.phone!.holding, id) && !mutedIds(live.phone!.mutes).includes(id))
    const names: Record<string, string> = { user: identityFor(live).name }
    mates.forEach((id) => { names[id] = characters.find((item) => item.id === id)?.name || '某人' })
    const poll = createPoll({ question, options, voters: ['user', ...mates], names, at: Date.now() })
    if (!poll) return
    const messageId = nextMessageId(live.messages)
    patchPhoneConversation(live.id, (item) => ({ ...item, messages: [...item.messages, { id: messageId, role: 'user', text: pollUserText(poll), poll }], updatedAt: Date.now() }))
    requestChatLatestScroll(live.id)
    const recent = live.messages.filter((message) => !message.phoneNotice && message.text?.trim()).slice(-12).map((message) => `${message.role === 'user' ? phoneAuthorName(message, names.user, live.phone) : messageCharacterName(message, live)}：${(message.role === 'assistant' ? cleanPhoneOutput(message.text) : message.text).replace(/\s+/g, ' ').slice(0, 100)}`).join('\n')
    mates.forEach((id, index) => {
      window.setTimeout(async () => {
        const who = characters.find((item) => item.id === id)
        let vote: ReturnType<typeof parsePollVote> = null
        try {
          const channel = conversationApiFor(live, id, api)
          if (who && isApiChannelComplete(channel)) {
            const prompt = buildPollPrompt(poll, { name: who.name, userName: names.user, recent })
            const persona = [who.description, who.personality].filter(Boolean).join('\n').slice(0, 1200)
            let output = ''
            await completeChat({ api: channel, temperature: 0.9, topP, maxTokens: 400, streaming: false, timeoutMs: 45_000, signal: new AbortController().signal, onDelta: (delta) => { output += delta }, messages: [
              { role: 'system', content: `你是${who.name}。${persona ? `\n人设：\n${persona}` : ''}\n${prompt.system}` },
              { role: 'user', content: prompt.user },
            ] })
            vote = parsePollVote(output, poll.options)
          }
        } catch { vote = null }
        updatePoll(live.id, messageId, (current) => castPollVote(current, id, vote))
      }, index * 600)
    })
  }
  const votePoll = (messageId: number, option: number) => {
    if (!activeConversation) return
    updatePoll(activeConversation.id, messageId, (current) => castPollVote(current, 'user', { option }))
  }
  /** v479 回应群友的开局邀请：来！→ 按发起人+点名的人+随机补位直接开；不玩 → 卡片标上。 */
  const answerGameInvite = (messageId: number, join: boolean) => {
    const live = activeConversation && conversationsRef.current.find((item) => item.id === activeConversation.id)
    const target = live?.messages.find((message) => message.id === messageId)
    if (!live?.phone || live.phone.dm || !target?.gameInvite || target.gameInvite.status) return
    const invite = target.gameInvite
    if (join && (readBigTwo(live.phone.bigTwo) || readUndercover(live.phone.undercover))) { flashPhoneToast('已经有一局在玩了，先散了再开'); return }
    const mark = (status: GameInvite['status']) => patchPhoneConversation(live.id, (item) => ({ ...item, messages: item.messages.map((message) => message.id === messageId && message.gameInvite ? { ...message, gameInvite: { ...message.gameInvite, status } } : message) }))
    if (!join) { mark('declined'); return }
    const ids = inviteLineup(invite, (live.participantIds || []).filter((id) => !isPhoneHeld(live.phone!.holding, id)))
    if (ids.length < 3) { flashPhoneToast('群里人不够开这一局'); return }
    mark('joined')
    if (invite.game === 'bigtwo') startBigTwo(live.id, ids)
    else startUndercover(live.id, ids, true)
  }
  const receiveTakeout = (messageId: number) => {
    const conversation = activeConversation
    // v505 右上角小窗 / 送达灰字也走这里：正在回复时也能签收（只记签收、这次不发道谢，不打断这一轮）。
    if (!conversation?.phone) return
    const live = conversationsRef.current.find((item) => item.id === conversation.id) || conversation
    const target = live.messages.find((message) => message.id === messageId)
    if (!target?.takeout || target.takeout.received) return
    const messagesNow = live.messages.map((message) => message.id === messageId && message.takeout ? { ...message, takeout: { ...message.takeout, received: true } } : message)
    const updated = { ...live, messages: messagesNow }
    setConversations((list) => list.map((item) => item.id === live.id ? { ...item, messages: item.messages.map((message) => message.id === messageId && message.takeout ? { ...message, takeout: { ...message.takeout, received: true } } : message) } : item))
    markTakeoutNotified([target.takeout.id])
    if (isGenerating) { flashPhoneToast('✅ 已确认收货'); return }
    const thanks = `${live.phone?.dm || !target.characterId ? '' : `@${characters.find((item) => item.id === target.characterId)?.name || target.takeout.fromName} `}${TAKEOUT_THANKS}`
    void sendMessage(thanks, messagesNow, updated).catch(() => undefined)
  }
  // v505 外卖提醒：到下一个阶段变化的时刻把 takeoutTick 拨一下；回到前台也拨一下（后台时错过的送达提醒这时补一次）。
  const markTakeoutNotified = (ids: string[]) => {
    try { const list = readTakeoutNotified(localStorage.getItem(TAKEOUT_NOTIFIED_KEY)); localStorage.setItem(TAKEOUT_NOTIFIED_KEY, JSON.stringify([...list.filter((id) => !ids.includes(id)), ...ids].slice(-60))) } catch { /* 存不下就算了 */ }
  }
  useEffect(() => {
    const now = Date.now()
    let next: number | undefined
    for (const item of conversations) if (item.phone) { const at = nextTakeoutChangeAt(item.messages, now); if (at !== undefined && (next === undefined || at < next)) next = at }
    if (next === undefined) return
    const timer = window.setTimeout(() => setTakeoutTick(Date.now()), Math.min(2_000_000_000, Math.max(300, next - now + 400)))
    return () => window.clearTimeout(timer)
  }, [conversations, takeoutTick])
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') setTakeoutTick(Date.now()) }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])
  useEffect(() => {
    if (!persistenceReady) return
    const now = Date.now()
    let notified: string[] = []
    try { notified = readTakeoutNotified(localStorage.getItem(TAKEOUT_NOTIFIED_KEY)) } catch { /* 没有就当都没提醒过 */ }
    const alerts = conversationsRef.current.filter((item) => item.phone).flatMap((item) => takeoutDeliveryAlerts(item.messages, notified, now))
    if (!alerts.length) return
    const line = `${takeoutPinText(alerts[0]).title.replace(/^🛵 /, '')}到了，记得确认收货`
    if (document.visibilityState === 'visible') {
      flashPhoneToast(`🛵 ${line}`, 4200)
      try { navigator.vibrate?.([120, 60, 120]) } catch { /* 不支持震动 */ }
    } else {
      // 页面在后台：有通知权限就弹一条系统通知；没有就先不记，回到前台时再弹页面提示。
      let shown = false
      try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') { new Notification('外卖送到啦', { body: line }); shown = true } } catch { /* iOS 网页不一定能弹 */ }
      if (!shown) return
    }
    markTakeoutNotified(alerts.map((entry) => entry.order.id))
  }, [takeoutTick, persistenceReady])
  const jumpToTakeout = (messageId: number) => {
    const list = messageListRef.current
    const node = list?.querySelector(`[data-pwx-mid="${messageId}"] .takeout-card`) || list?.querySelector(`[data-message-id="${messageId}"] .takeout-card`) || list?.querySelector(`[data-message-id="${messageId}"]`)
    if (!node) { flashPhoneToast('外卖卡片在更早的消息里，往上翻「加载更早」能看到'); return }
    node.scrollIntoView({ block: 'center', behavior: 'smooth' })
    node.classList.add('flash')
    window.setTimeout(() => node.classList.remove('flash'), 1600)
  }
  void pointsTick // 金币变了就重算今日榜
  const latestAssistantId = (() => { for (let i = messages.length - 1; i >= 0; i -= 1) if (messages[i].role === 'assistant') return messages[i].id; return undefined })()
  /** v454 一场小剧场里的消息（开演那行之后、落幕前），给小剧场窗口排成小说。正在写的那条挂 typing。 */
  const theaterStageItems = (conversation: Conversation, theater: PhoneTheater | PhoneTheaterRecord, generating: boolean): StageItem[] => {
    const userName = identityFor(conversation).name
    const endId = 'endMsgId' in theater ? theater.endMsgId : Infinity
    const lastId = conversation.messages[conversation.messages.length - 1]?.id
    return conversation.messages.filter((message) => message.id > theater.startMsgId && message.id <= endId).flatMap((message): StageItem[] => {
      if (message.phoneRecall) return []
      if (message.phoneNotice && isStageFailedReply(message, '')) return [{ id: message.id, kind: 'fail', speakerId: message.characterId, name: characterForMessage(message, conversation)?.name || '某人', text: '' }]
      if (message.phoneNotice) return message.text?.trim() ? [{ id: message.id, kind: 'note', name: '', text: message.text }] : []
      if (message.role === 'user') {
        const text = (message.text || '').trim()
        if (message.sticker || (!text && message.images?.length)) return [{ id: message.id, kind: 'note', name: '', text: `${userName}${message.sticker ? '发了一个表情' : '发了一张图'}` }]
        return text ? [{ id: message.id, kind: 'me', name: userName, text }] : []
      }
      const name = characterForMessage(message, conversation)?.name || '某人'
      const streaming = generating && message.id === lastId
      const pending = isPendingAssistantText(message.text || '') || phaseStartedAtRef.current.has(`${conversation.id}|${message.id}`)
      // v456 这条开头的场景栏 → 场景卡（正文里剥掉；两行时间 / 地点也剥）。先看正文里还在的，没有再看存下来的 stageScene。
      const scene = pending ? null : parseTheaterScene(message.text || '') || message.stageScene || null
      const text = pending ? '' : stripTheaterSceneTag(stripLeadingSpeakerLabels(cleanPhoneOutput(message.text || ''), [name]), { anyHeader: true })
      // v455 没写出来的（没连上 / 空回复 / 被过滤 / 卡在「正在回应…」）：一行可点的「X这段没写出来 · 重新生成」。
      if (!streaming && !(generating && pending) && isStageFailedReply(message, text)) return [{ id: message.id, kind: 'fail', speakerId: message.characterId, name, text: '' }]
      if (!text && !streaming) return []
      // v457 心声：cleanPhoneOutput 已经把 [心声:…] 剥掉，这里取出来挂在这段上，窗口里点头像看。
      const voice = streaming || pending ? '' : extractInnerVoice(message.text || '').voice
      return [{ id: message.id, kind: 'cast', speakerId: message.characterId, name, text, typing: streaming, ...(scene ? { scene } : {}), ...(voice ? { voice } : {}) }]
    })
  }
  /** v455 小剧场窗口里的「重新生成」：跟群里长按「重新生成」同一条路（regenerateMessage），用的是她现在给这个人设的模型 / 渠道；戏的提示词块照常带上，外加演员那句 nudge。 */
  const regenerateStageMessage = (conversationId: string, messageId: number) => {
    if (!activeConversation || activeConversation.id !== conversationId || isGenerating || phoneTurnRunningRef.current.has(conversationId)) return
    const message = activeConversation.messages.find((item) => item.id === messageId)
    if (!message || message.role !== 'assistant') return
    setStageRegenPending(true)
    const inCast = Boolean(readPhoneTheater(activeConversation.phone?.theater)?.castIds.includes(message.characterId || ''))
    void regenerateMessage(message, inCast ? { phoneNudge: phoneTheaterNudge({ userName: identityFor(activeConversation).name, open: false, allowSkip: false }) } : {}).then(() => { if (inCast) notePhoneTheaterReplies(conversationId, 1) })   // v459 重新生成的那段也算一段
  }
  /**
   * v457 小剧场窗口里的 AI 帮答：照搬群里「AI 帮答」——同一个渠道 / 模型（AI 帮答设置）、同一份 buildReplyHelperMessages、
   * 同样的参数和 90 秒超时、cleanReplyHelperDraft；只多给番外背景、此刻场景和窗口里的戏（最近 30 段），角色卡换成上场的人。
   * 回草稿给窗口填进输入框（不发）；失败 throw，窗口里一行小字。
   */
  const generateStageHelperDraft = async (conversationId: string, theaterId: string, currentLine: string) => {
    const conversation = conversationsRef.current.find((item) => item.id === conversationId)
    const stage = readPhoneTheater(conversation?.phone?.theater)
    if (!conversation || !stage || stage.id !== theaterId) throw new Error('这场戏已经落幕了')
    const baseChannel = apiChannels.find((item) => item.id === replyHelperApiId) || api
    const helperApi = withApiModel(baseChannel, replyHelperModelName || baseChannel.modelName)
    if (!helperApi.baseUrl.trim() || !helperApi.apiKey.trim() || !helperApi.modelName.trim()) throw new Error('API 尚未配置完整，请在「AI 帮答设置」中选择渠道和模型。')
    const who = identityFor(conversation)
    const cast = stage.castIds.map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))
    const cardText = cast.map((item) => buildReplyHelperCardBrief(item, who.name)).filter(Boolean).join('\n\n━━━━\n\n')
    const recent = theaterStageItems(conversation, stage, false).filter((item) => item.kind === 'cast' || item.kind === 'me').slice(-30)
    const promptMessages = buildReplyHelperMessages({
      userName: who.name,
      userDescription: who.description,
      conversationTitle: `${shownTitle(conversation)} · 小剧场${stage.title ? `「${stage.title}」` : ''}`,
      characterCard: cardText.length > REPLY_HELPER_CARD_BUDGET ? `${cardText.slice(0, REPLY_HELPER_CARD_BUDGET)}\n……（角色卡过长，后面略）` : cardText,
      currentDraft: currentLine,
      recentMessages: recent.map((item) => ({ author: item.name, text: item.text })),
      theater: { background: stage.background, time: stage.time, place: stage.place, env: stage.env, castNames: cast.map((item) => item.name) },
    })
    let output = ''
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 90_000)
    try {
      await completeChat({ api: helperApi, messages: promptMessages, temperature: .75, topP: .95, maxTokens: REPLY_HELPER_MAX_TOKENS, streaming: false, signal: controller.signal, onDelta: (delta) => { output += delta } })
    } catch (error) {
      throw new Error(controller.signal.aborted ? '等了 90 秒还没回，已停止，可以再试一次。' : error instanceof Error ? error.message : '生成失败')
    } finally {
      window.clearTimeout(timeout)
    }
    const nextDraft = stripTheaterSceneTag(stripInnerVoice(cleanReplyHelperDraft(output)), { anyHeader: true }).trim()
    if (!nextDraft) throw new Error('模型没有生成可用草稿')
    return nextDraft
  }
  /** v455 她在窗口里点场景栏手动改时间 / 地点（只改进行中的那场）。 */
  const setStageScene = (conversationId: string, theaterId: string, scene: { time: string; place: string; env?: string }) => {
    patchPhoneConversation(conversationId, (item) => {
      const now = readPhoneTheater(item.phone?.theater)
      if (!now || now.id !== theaterId) return item
      const next = setTheaterSceneManual(now, scene)
      return next === now ? item : { ...item, phone: { ...item.phone!, theater: next } }
    })
  }
  /** v454 在小剧场窗口里说一句：走群聊同一条发送（落进群聊、算她的消息）；他们还在写就先收住这一轮，跟输入框一样。 */
  const sendStageLine = (conversationId: string, text: string) => {
    if (!activeConversation || activeConversation.id !== conversationId) return
    if (isGenerating || phoneTurnRunningRef.current.has(conversationId)) abortConversation(conversationId)
    void sendMessage(text)
  }
  // v454 群聊里收起来：一场小剧场的消息只在第一条的位置画一张卡「🎭 小剧场《标题》· N 段 · 点开看」，点开 = 小剧场窗口（落幕的只读重看）。
  const theaterCardAt = new Map<number, string>()
  if (activeConversation?.phone && !activeConversation.phone.dm) {
    const seen = new Set<string>()
    for (const message of renderedChatMessages) {
      const stage = theaterOfMessage(activeConversation.phone, message.id)
      if (!stage || seen.has(stage.id)) continue
      seen.add(stage.id)
      theaterCardAt.set(message.id, stage.id)
    }
  }
  const renderChatMessage = (message: Message) => {
    if (activeConversation?.phone && !activeConversation.phone.dm) {
      const stage = theaterOfMessage(activeConversation.phone, message.id)
      if (stage && !expandedTheaters.includes(stage.id)) {
        if (theaterCardAt.get(message.id) !== stage.id) return null
        const ended = 'endMsgId' in stage
        const count = buildStagePassages(theaterStageItems(activeConversation, stage, false)).filter((item) => item.kind === 'cast' || item.kind === 'me').length
        const conversationId = activeConversation.id
        const typing = !ended && isGenerating
        return <div key={message.id} data-message-id={message.id} className="pwx-stage-card-row">
          <button type="button" className={`pwx-stage-card${ended ? ' ended' : ''}`} {...oneTap(() => { stageMinimizedRef.current.delete(stage.id); setStageView({ conversationId, theaterId: stage.id }) })}>
            <span>{theaterCardLabel(stage, count, ended)}</span>
            {typing && <small>演员正在写……</small>}
            {!typing && (stage.time || stage.place) && <small>{[stage.time, stage.place].filter(Boolean).join(' · ')}</small>}
          </button>
          <button type="button" className="pwx-stage-card-expand" {...oneTap(() => setExpandedTheaters((current) => current.includes(stage.id) ? current : [...current, stage.id]))}>在群里展开</button>
        </div>
      }
    }
    if (activeConversation?.phone && !activeConversation.phone.dm && message.phoneGame) {
      const round = message.phoneGame
      const current = activeConversation.phone.game?.id === round.id
      const live = current && isPhoneGameLive(activeConversation.phone.game, activeConversation.messages)
      return <div key={message.id} data-message-id={message.id}><PhoneGameCard round={round} active={live} idleEnded={current && !live} busy={isGenerating} onNext={() => void playPhoneGame(activeConversation, round.kind, round.players, round.truthMode, '', round)} onEnd={endPhoneGame} /></div>
    }
    if (message.sensorEvent) return <div key={message.id} data-message-id={message.id} className="sensor-event-line" role="note">{message.sensorEvent.label}</div>
    if (activeConversation?.phone && message.phoneKickApply) {
      // v419 留置区的人写来的入群申请（同意 / 拒绝；处理过的只显示结果）
      const card = message.phoneKickApply
      const conv = activeConversation
      return <div key={message.id} data-message-id={message.id}><PhoneKickApplyRow name={card.targetName} text={card.text} state={kickCardState(message.id, card, conv.phone?.holding, conv.phone?.kickOutcomes)} onApprove={() => rejoinPhoneMember(conv.id, card.targetId)} onReject={() => rejectPhoneApply(conv.id, card.targetId)} /></div>
    }
    if (message.phoneRecall) {
      const reeditable = phoneRecallDraftRef.current.has(`${activeConversation?.id}:${message.id}`)
      return <div key={message.id} data-message-id={message.id} className="phone-system-notice phone-recall-notice" role="note"><span>{PHONE_RECALL_NOTICE}</span>{reeditable && <button type="button" className="phone-recall-reedit" onClick={() => reeditRecalledMessage(message)}>重新编辑</button>}</div>
    }
    if (message.phoneNotice) return <div key={message.id} data-message-id={message.id} className={`phone-system-notice deletable${isPhoneFailNotice(message) ? ' retryable' : ''}`} role="note">{isPhoneFailNotice(message) ? <button type="button" className="phone-notice-retry" title="点一下重试" onClick={() => retryPhoneRound(message)}>{message.text}</button> : <span>{message.text}</span>}<button type="button" className="phone-notice-delete" aria-label="删除这条提示" title="删除这条提示" onClick={() => deletePhoneNotice(message)}>×</button></div>
    if (activeConversation?.phone && message.role === 'user' && PAT_LINE.test(message.text.trim())) return <div key={message.id} data-message-id={message.id} className="phone-system-notice phone-pat-notice" role="note">{message.text.trim().replace(/[@＠]/g, '')}</div>
    const messageCharacter = resolveMessageCharacter(message)
    const isUser = message.role === 'user'
    // v489 她用「其他身份」发的：右边，但头像 / 名字用那个身份的。
    const altInfo = isUser && activeConversation?.phone && !activeConversation.phone.dm ? phoneAltOf(message, activeConversation.phone) : undefined
    const authorName = isUser ? altInfo?.name || identity.name : messageCharacter.name
    const avatar = isUser ? altInfo ? altInfo.avatar : identity.avatar : messageCharacter.avatar
    const patTarget = !isUser && activeConversation?.phone && messageCharacter.id ? messageCharacter : null
    const avatarNode = <div className="message-avatar" onPointerUp={patTarget ? () => patAvatar(patTarget.id, patTarget.name) : undefined}>{avatar ? <img src={avatar} alt="" /> : authorName.slice(-1)}</div>
    let displayText = isUser && activeConversation?.kind === 'group' ? message.text.replace(/^(?:[@＠][^\s@＠]+\s*)+/, '').trim() : message.text
    if (!isUser && activeConversation?.kind === 'group') {
      displayText = stripLeadingSpeakerLabels(displayText, [
        ...groupParticipants.map((participant) => participant.name),
        messageCharacter.name,
        '旁白',
        '裴成砚剧场·旁白导演',
      ])
    }
    if (!isUser && !activeConversation?.phone && displayText.includes('表情')) displayText = stripReactionTag(displayText)
    if (!isUser && activeConversation?.phone) {
      const cleaned = cleanPhoneOutput(displayText)
      displayText = cleaned || (containsPhoneReasoning(displayText) ? '（已拦截模型内部分析，未作为群聊发言。）' : displayText)
    }
    if (activeConversation?.phone && !isUser) displayText = fixStageMentions(displayText, identities.map((item) => item.name), identity.name)
    const packetInfo = activeConversation?.phone ? parseRedPacketLine(displayText) : null
    if (packetInfo) displayText = displayText.replace(packetInfo.line, '').replace(/\n{2,}/g, '\n').trim()
    const transferInfo = activeConversation?.phone && isUser ? parseTransferLine(displayText) : null
    if (transferInfo) displayText = displayText.replace(transferInfo.line, '').replace(/\n{2,}/g, '\n').trim()
    const giftInfo = activeConversation?.phone && isUser ? parsePhoneGiftLine(displayText, readPhoneGifts()) : null
    if (giftInfo) displayText = displayText.replace(giftInfo.line, '').replace(/\n{2,}/g, '\n').trim()
    const takeoutOrder = activeConversation?.phone ? message.takeout : undefined
    if (takeoutOrder && isUser) displayText = displayText.replace(TAKEOUT_USER_LINE, '').replace(/^(?:[@＠][^\s@＠]+\s*)+/, '').trim()
    if (message.poll && isUser && activeConversation?.phone && !activeConversation.phone.dm) displayText = ''
    if (isUser && !displayText && !message.images?.length && !packetInfo && !transferInfo && !giftInfo && !takeoutOrder && !message.poll) return null
    if (!isUser && !isGenerating && isPendingAssistantText(message.text || '')) return null
    const streaming = message.role === 'assistant' && isGenerating && message.id === messages[messages.length - 1]?.id
    // v204：剧情卡点歌——流式结束那一刻再补一次自动切歌；只有最新一条助手消息的卡会提示「点播放」。
    const filmAutoplay = !isUser && filmCardEnabled && !activeConversation?.phone && !(activeConversation?.directorCharacterId && messageCharacter.id === activeConversation.directorCharacterId)
    const filmLatest = filmAutoplay && message.id === latestAssistantId
    const imageGrid = message.images?.length ? <div className={`message-images count-${Math.min(message.images.length, 4)}`} data-pwx-mid={activeConversation?.phone ? message.id : undefined}>{message.images.map((image) => <button type="button" key={image.id} aria-label="查看图片" onClick={() => { if (activeConversation?.phone && phoneLongPress.justFired()) return; setViewerImage(image) }}><img src={image.dataUrl} alt="" loading="lazy" decoding="async" style={message.images!.length === 1 ? { aspectRatio: `${image.width} / ${image.height}` } : undefined} /></button>)}</div> : null
    // Opening message of a solo chat: card home pages (Tavo / SillyTavern style) can
    // jump to another opening, which replaces this message's text in place.
    const openingConversationId = activeConversation?.id
    const isOpening = !isUser && activeConversation?.kind !== 'group' && activeConversation?.messages[0]?.id === message.id
    const openingGreetings = isOpening ? [messageCharacter.greeting, ...messageCharacter.alternateGreetings].filter((item) => typeof item === 'string') : undefined
    const selectOpening = isOpening ? (_index: number, text: string) => setConversations((current) => current.map((item) => item.id === openingConversationId ? { ...item, messages: item.messages.map((entry) => entry.id === message.id ? { ...entry, text } : entry), updatedAt: Date.now() } : item)) : undefined
    const phaseStartedAt = streaming && activeConversation ? phaseStartedAtRef.current.get(`${activeConversation.id}|${message.id}`) : undefined
    // v218：布丁来信在小手机里也用名字胶囊 + 小信封；其他档案主题仍只用于主剧情。
    const archiveTheme = activeConversation?.phone ? null : chatTheme === 'pudding' ? 'pudding' : (chatTheme === 'academy' || chatTheme === 'vinyl' || chatTheme === 'mobile' || chatTheme === 'letter' || chatTheme === 'mistnote' || chatTheme === 'nightglow' || chatTheme === 'shanhe' || chatTheme === 'creamink' || chatTheme === 'greynote' || chatTheme === 'frostnote') ? chatTheme : null
    const textContent = phaseStartedAt !== undefined ? <PhaseElapsed label={displayText} startedAt={phaseStartedAt} /> : displayText ? <MessageContent text={displayText} role={message.role} character={messageCharacter} noStatus={Boolean(activeConversation?.phone)} paper={archiveTheme || (activeConversation?.phone ? false : chatTheme === 'scrapbook' ? 'scrapbook' : chatTheme === 'paper')} userName={identity.name} layout={archiveTheme ? 'flat' : chatLayout} streaming={streaming} greetings={openingGreetings} onSelectGreeting={selectOpening} messageId={message.id} filmAutoplay={filmAutoplay} filmLatest={filmLatest} statusTheme={activeConversation?.phone ? 'card' : statusTheme} opening={isOpening && !activeConversation?.phone} plotImages={message.plotImages} onOpenImage={setViewerImage} /> : null
    const quoteExists = Boolean(message.quote && messages.some((item) => String(item.id) === message.quote!.messageId))
    const quoteBlock = isUser && message.quote && activeConversation?.phone ? <button type="button" className={`phone-message-quote${quoteExists ? '' : ' missing'}`} aria-label={quoteExists ? `跳到被引用的消息：${message.quote.author}` : '被引用的消息已不在'} disabled={!quoteExists} onClick={() => jumpToQuoted(message.quote!.messageId)}><b>{message.quote.author}：</b>{message.quote.text}</button> : null
    const body = imageGrid ? <>{imageGrid}{textContent}</> : textContent
    const packetList = packetInfo ? readRedPackets() : []
    const packetFound = packetInfo && activeConversation ? findRedPacket(packetList, activeConversation.id, packetInfo, message.id) : null
    const packetCard = packetInfo && activeConversation ? <RedPacketCard info={packetInfo} packet={packetFound} ordinal={packetFound ? redPacketOrdinal(packetList, packetFound) : undefined} onOpen={() => setRedPacketView({ info: packetInfo, near: message.id })} /> : null
    const withQuote = quoteBlock ? <>{body}{quoteBlock}</> : body
    const transferCard = transferInfo ? <TransferCard toName={transferInfo.toName} amount={transferInfo.amount} note={transferInfo.note} /> : null
    const giftCard = giftInfo ? <PhoneGiftCard info={giftInfo} /> : null
    const pollInfo = activeConversation?.phone && !activeConversation.phone.dm ? message.poll : undefined
    const pollCard = pollInfo ? <PollCard poll={pollInfo} nameOf={(id) => pollInfo.names[id] || '某人'} onVote={(option) => votePoll(message.id, option)} /> : null
    const inviteInfo = activeConversation?.phone && !activeConversation.phone.dm ? message.gameInvite : undefined
    const inviteCard = inviteInfo ? <div className={`game-invite-card${inviteInfo.status ? ' done' : ''}`} aria-label={`开局邀请：${GAME_INVITE_LABEL[inviteInfo.game]}`}><div className="game-invite-head"><span aria-hidden="true">{inviteInfo.game === 'bigtwo' ? '🃏' : '🕵️'}</span><strong>{inviteInfo.fromName} 想开一局{GAME_INVITE_LABEL[inviteInfo.game]}</strong></div>{inviteInfo.ids.length > 0 && <small>点名：{inviteInfo.ids.map((id) => characters.find((item) => item.id === id)?.name || '某人').join('、')}</small>}{inviteInfo.status ? <em>{inviteInfo.status === 'joined' ? '你答应了' : '这把没玩'}</em> : <div className="game-invite-actions"><button type="button" onClick={() => answerGameInvite(message.id, false)} disabled={isGenerating}>不玩</button><button type="button" className="go" onClick={() => answerGameInvite(message.id, true)} disabled={isGenerating}>来！</button></div>}</div> : null
    const takeoutCard = takeoutOrder ? <TakeoutCard order={takeoutOrder} onReceived={takeoutOrder.toId === 'user' && !isGenerating ? () => receiveTakeout(message.id) : undefined} /> : null
    const content = <>{withQuote}{packetCard}{transferCard}{giftCard}{takeoutCard}</>

    const actionRow = <div className="message-action-row">
        <button className={`message-bookmark-button ${activeConversation?.bookmarks?.[String(message.id)] ? 'active' : ''}`} aria-label={activeConversation?.bookmarks?.[String(message.id)] ? '取消书签' : '加入书签'} aria-pressed={Boolean(activeConversation?.bookmarks?.[String(message.id)])} onClick={() => updateBookmark(message.id, activeConversation?.bookmarks?.[String(message.id)] ? null : '')}>{activeConversation?.bookmarks?.[String(message.id)] ? '★' : '☆'}</button>
        <button className="message-action-trigger" aria-label="消息操作" onClick={() => setMessageMenuId(message.id)}>•••</button>
        {!isUser && !streaming && replyAlternatives(message).length > 1 && <nav className="reply-version-controls" aria-label={`${authorName}的回复版本`}><button aria-label="上一版回复" disabled={isGenerating || !(message.selectedAlternative || 0)} onClick={() => switchReplyVersion(message, (message.selectedAlternative || 0) - 1)}>‹</button><span>第 {(message.selectedAlternative || 0) + 1} / {replyAlternatives(message).length} 版</span><button aria-label="下一版回复" disabled={isGenerating || (message.selectedAlternative || 0) >= replyAlternatives(message).length - 1} onClick={() => switchReplyVersion(message, (message.selectedAlternative || 0) + 1)}>›</button></nav>}
        {message.role === 'assistant' && message.id === messages[messages.length - 1]?.id && activeConversation?.kind !== 'group' && <button className="continue-turn-button" aria-label="让角色继续下一条" title="继续下一条" disabled={isGenerating} onClick={() => void continueSingleTurn()}>▶</button>}
        {(() => { const at = messageTime(message); return at ? <time className="message-time">{phoneTimeLabel(at)}</time> : null })()}
      </div>

    // v412：小手机一律仿微信（照顾祁砚）：他一句一行一个气泡、每个气泡都带头像（群里头像上方写名字），她的绿色气泡在右边。
    // 旧消息里（…）/*…* 的动作和这轮的 [心声:…] 都收进头像后面的心声卡；没有任何可见的操作按钮，长按气泡出菜单。
    if (activeConversation?.phone) {
      const innerVoice = !isUser ? extractInnerVoice(message.text || '').voice : ''
      const splitLines = (text: string) => isUser ? [{ kind: 'say' as const, text }] : splitPhoneBubbles(text, { short: false })
      // v413 表情：她发的表情整条只画那张图；他单独写的 [表情:x] 拆成一张张不带气泡的表情，前后的字照旧一句一个气泡。
      const stickerAnimate = message.id >= (messages[Math.max(0, messages.length - NOTO_ANIM_RECENT)]?.id ?? 0)
      const stickerNode = (sticker: MessageSticker, key: string) => ({ key, node: <div className="pwx-sticker" data-pwx-mid={message.id}><PhoneStickerView sticker={sticker} stickers={phoneStickers} still={isUser ? message.images?.[0]?.dataUrl : undefined} animate={stickerAnimate} /></div>, bubble: false })
      const segments: Array<{ kind: 'text'; text: string } | { kind: 'sticker'; name: string }> = phaseStartedAt !== undefined || !displayText || message.sticker ? [] : isUser ? [{ kind: 'text', text: displayText }] : splitStickerSegments(displayText)
      const flow = segments.flatMap((segment): Array<{ kind: 'say' | 'act' | 'sticker'; text: string }> => segment.kind === 'sticker' ? [{ kind: 'sticker' as const, text: segment.name }] : splitLines(segment.text))
      const acts = flow.filter((bubble) => bubble.kind === 'act').map((bubble) => bubble.text)
      const says = flow.filter((bubble) => bubble.kind === 'say').map((bubble) => bubble.text)
      const pieces: Array<{ key: string; node: React.ReactNode; bubble: boolean }> = []
      if (message.sticker) pieces.push(stickerNode(message.sticker, 'stk'))
      else if (imageGrid) pieces.push({ key: 'img', node: imageGrid, bubble: false })
      if (phaseStartedAt !== undefined) pieces.push({ key: 'phase', node: <div className="pwx-bubble pwx-typing">{textContent}</div>, bubble: true })
      // v453 小剧场里的戏：（动作）不收进心声卡，直接在气泡之间写成小灰字。
      const theaterLine = !isUser && !activeConversation.phone.dm && Boolean(theaterOfMessage(activeConversation.phone, message.id))
      flow.forEach((bubble, index) => {
        if (bubble.kind === 'sticker') pieces.push(stickerNode(pickSticker(bubble.text, phoneStickers), `k${index}`))
        else if (bubble.kind === 'say') pieces.push({ key: `s${index}`, node: <div className="pwx-bubble" data-pwx-mid={message.id}>{bubble.text}</div>, bubble: true })
        else if (theaterLine) pieces.push({ key: `a${index}`, node: <div className="pwx-theater-act" data-pwx-mid={message.id}>{bubble.text}</div>, bubble: false })
      })
      // 旧消息整条只有动作：气泡里只放「……」，动作收进心声卡。
      if (!theaterLine && !says.length && acts.length && !imageGrid && !message.sticker && !flow.some((bubble) => bubble.kind === 'sticker') && phaseStartedAt === undefined) pieces.push({ key: 'act-only', node: <div className="pwx-bubble pwx-act-only" data-pwx-mid={message.id}>……</div>, bubble: true })
      if (packetCard) pieces.push({ key: 'packet', node: <div data-pwx-mid={message.id}>{packetCard}</div>, bubble: false })
      if (transferCard) pieces.push({ key: 'transfer', node: <div data-pwx-mid={message.id}>{transferCard}</div>, bubble: false })
      if (giftCard) pieces.push({ key: 'gift', node: <div data-pwx-mid={message.id}>{giftCard}</div>, bubble: false })
      if (takeoutCard) pieces.push({ key: 'takeout', node: <div data-pwx-mid={message.id}>{takeoutCard}</div>, bubble: false })
      if (inviteCard) pieces.push({ key: 'invite', node: <div data-pwx-mid={message.id}>{inviteCard}</div>, bubble: false })
      if (pollCard) pieces.push({ key: 'poll', node: <div data-pwx-mid={message.id}>{pollCard}</div>, bubble: false })
      if (!pieces.length) return null
      const showName = (!isUser || Boolean(altInfo)) && activeConversation.kind === 'group' && !activeConversation.phone.dm
      const hidden = theaterLine ? [] : acts
      const hasVoice = Boolean(innerVoice || hidden.length)
      const openVoice = () => setPhoneVoice({ name: authorName, voice: innerVoice, acts: hidden, pat: patTarget ? { id: patTarget.id, name: patTarget.name } : undefined, group: canAt })
      const face = avatar ? <img src={avatar} alt="" /> : <span>{authorName.slice(-1)}</span>
      // v414：群里长按别人的头像 = 输入框里加「@名字 」（像微信）；松手不再开心声卡 / 拍一拍。点一下照旧。
      const canAt = showName && Boolean(message.characterId && activeConversation.participantIds?.includes(message.characterId))
      const avatarPress = (tap?: () => void) => canAt ? {
        onPointerDown: (event: React.PointerEvent) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return
          const press = avatarPressRef.current
          window.clearTimeout(press.timer)
          press.x = event.clientX; press.y = event.clientY; press.fired = false
          press.timer = window.setTimeout(() => { press.timer = 0; press.fired = true; setDraft((current) => appendMention(current, authorName)); if (navigator.vibrate) navigator.vibrate(10) }, AVATAR_PRESS_MS)
        },
        onPointerMove: (event: React.PointerEvent) => { const press = avatarPressRef.current; if (press.timer && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) { window.clearTimeout(press.timer); press.timer = 0 } },
        onPointerCancel: () => { const press = avatarPressRef.current; window.clearTimeout(press.timer); press.timer = 0; press.fired = false },
        onPointerUp: (event: React.PointerEvent) => {
          const press = avatarPressRef.current
          window.clearTimeout(press.timer); press.timer = 0
          if (press.fired) { press.fired = false; event.preventDefault(); touchPhoneBurst(); composerRef.current?.focus(); return }
          tap?.()
        },
        onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
      } : { onPointerUp: tap }
      // v418 群里：第一个头像点一下就开卡片（有心声显示心声；没有也能在卡上拍一拍 / 禁言）。禁言中的头像角上一个小 🔇。
      const mutedMark = canAt && message.characterId && isPhoneMuted(activeConversation.phone.mutes, message.characterId) ? ' is-muted' : ''
      const avatarFor = (first: boolean) => first && (hasVoice || canAt)
        ? <button type="button" className={`pwx-avatar${hasVoice ? ' has-voice' : ''}${mutedMark}`} aria-label={hasVoice ? `看${authorName}的心声` : `${authorName}`} {...avatarPress(openVoice)}>{face}</button>
        : <div className={`pwx-avatar${mutedMark}`} {...avatarPress(patTarget ? () => patAvatar(patTarget.id, patTarget.name) : undefined)}>{face}</div>
      const versions = !isUser && !streaming && replyAlternatives(message).length > 1 ? <nav className="reply-version-controls pwx-versions" aria-label={`${authorName}的回复版本`}><button aria-label="上一版回复" disabled={isGenerating || !(message.selectedAlternative || 0)} onClick={() => switchReplyVersion(message, (message.selectedAlternative || 0) - 1)}>‹</button><span>第 {(message.selectedAlternative || 0) + 1} / {replyAlternatives(message).length} 版</span><button aria-label="下一版回复" disabled={isGenerating || (message.selectedAlternative || 0) >= replyAlternatives(message).length - 1} onClick={() => switchReplyVersion(message, (message.selectedAlternative || 0) + 1)}>›</button></nav> : null
      return <div key={message.id} data-message-id={message.id} className={`pwx-msg ${isUser ? 'me' : 'him'}${altInfo ? ' is-alt' : ''}`}>
        {pieces.map((piece, index) => <div key={piece.key} className="pwx-row">
          {avatarFor(index === 0)}
          <div className="pwx-col">{showName && <span className="pwx-name">{authorName}{message.characterId && activeConversation?.phone && !activeConversation.phone.dm && phoneAdminIds(activeConversation.phone.admins, activeConversation.participantIds).includes(message.characterId) && <em className="pwx-admin-tag">管理员</em>}</span>}{index === 0 && message.reactions?.length ? <div className="pwx-react-anchor">{piece.node}<ReactionBadges reactions={message.reactions} side={isUser ? 'me' : 'him'} userName={identity.name} /></div> : piece.node}{index === pieces.length - 1 && quoteBlock}</div>
        </div>)}
        {versions}
      </div>
    }

    const reactionBadges = message.reactions?.length ? <ReactionBadges reactions={message.reactions} side={isUser ? 'me' : 'him'} userName={identity.name} /> : null
    return <div key={message.id} data-message-id={message.id} className={`message-row ${message.role} message-layout-${chatLayout}${archiveTheme ? ` archive-row archive-${archiveTheme}` : ''}${reactionBadges ? ' has-reactions' : ''}`}>
      {archiveTheme === 'pudding' ? <><PuddingCapsule name={authorName} avatar={avatar} user={isUser} onAvatarTap={patTarget ? () => patAvatar(patTarget.id, patTarget.name) : undefined} /><PuddingLetter user={isUser} actions={actionRow}>{content}</PuddingLetter></> : archiveTheme ? <><ArchiveHeading theme={archiveTheme} name={authorName} avatar={avatar} user={isUser} /><div className="archive-body">{content}</div></> : chatLayout === 'flat' ? <div className="message-line message-line-flat">
        <div className="message-author">{avatarNode}<span>{authorName}</span></div>
        <div className="message-flat-body">{content}</div>
      </div> : <div className="message-line message-line-bubble">
        {avatarNode}
        <div className="message-bubble-column"><span className="message-bubble-author">{authorName}</span>{content}</div>
        {reactionBadges}
      </div>}
      {archiveTheme || chatLayout === 'flat' ? reactionBadges : null}
      {archiveTheme !== 'pudding' && actionRow}
      {message.role === 'assistant' && (message.finishReason === 'length' || message.finishReason === 'max_tokens') && <button className="message-continue" onClick={() => setDraft('请紧接上一句，从中断处继续，不要重复已经说过的内容。')}>回复达到上限 · 点此续写</button>}
      {message.role === 'assistant' && message.finishReason === 'content_filter' && <span className="message-finish-note">接口因内容过滤提前结束</span>}
    </div>
  }

  // v505 外卖阶段灰字：按时间算、不存进消息（不进模型上下文、不触发回复），挂在那个时刻之前的最后一条消息后面。takeoutTick 在 chatRowsDeps 里。
  const takeoutAnchors = page === 'chat' && activeConversation?.phone && takeoutTick ? takeoutNoticeAnchors(messages, takeoutStageNotices(messages, Date.now()), (item) => messageTime(item)) : undefined
  const withTakeoutNotices = (message: Message, row: React.ReactNode): React.ReactNode => {
    const notes = takeoutAnchors?.get(message.id)
    if (!notes?.length) return row
    return [row, ...notes.map((note) => <div key={`takeout-${note.key}`} className="phone-system-notice pwx-takeout-notice" role="note"><span>{note.text}</span>{note.receive && <button type="button" className="pwx-takeout-receive" onClick={() => receiveTakeout(note.messageId)}>外卖到了 · 点这里确认收货</button>}</div>)]
  }
  // v488 小手机提速：消息列表（最多 60~90 条，每条要拆气泡 / 剥心声 / 找头像）只在真正影响它的状态变了才重画。
  // 点心声、滚动时的跳转按钮、打字、桌宠走动、弹幕飘完、各种弹层开关这些「列表外」的状态变化不再把整列消息重算一遍。
  // CHAT_ROWS_DEPS = App 里除 CHAT_ROWS_SKIP 以外的全部 useState（src/chatRowsMemoV488.test.ts 会核对：新加的 useState 必须二选一写进来）。
  // CHAT_ROWS_SKIP（不进依赖）：phoneVoice chatJump phoneEmojiOpen phoneHoldTalk phoneToast composerExpanded composerToolsOpen phoneModesOpen petPosition phoneMenu quoteDraft viewerImage mentionPickerOpen danmaku messageMenuId；draft 来自 useScopedDraft，也不进。
  const chatRowsDeps: unknown[] = [
    takeoutTick, page, taskDueNotices, backstageTab, backstageDrafts, backstageReplying, backstageImages, backstageImageBusy, backstageTyping, backstageChatErrors, backstageSeenSnapshot, backstageNotice, backstageMembersOpen, history, drawer, conversationMenuId, phoneStickers, phoneMuteFor, phoneKickFor, phoneWalls, phoneWallFor, phoneWallReady, phoneWallStatus, messageEditor, phoneLock, phoneAutoStatus, pointsTick, phoneGamesId, bigTwoSetupId, bigTwoViewId, undercoverSetupId, undercoverViewId, theaterSheet, danmakuNote, stageView, stageRegenPending, expandedTheaters, redPacketSheetOpen, transferSheetOpen, takeoutSheetOpen, pollSheetOpen, phoneGiftSheetOpen, redPacketView, exportRange, characterMenuId, characterQuery, characterSelectionMode, selectedCharacterIds, collapsedLibraryGroups, phoneTab, momentSeed, phoneDraft, collapsedChatGroups, chatGroupSheet, chatGroupEditor, groupEditor, librarySheet, groupDraft, groupDirectorDraft, directorEditorTarget, groupReplyMode, pendingImages, imageBusy, replyHelperState, replyHelperApiId, replyHelperModelName, memberPickerOpen, memberManagementMode, managedMemberIds, characterIntroExpanded, characters, activeId, workshopLoadId, conversations, conversationTrash, plotTemplates, plotImageGeneration, todayPlotImageCount, requestPreviews, storyProjects, activeConversationId, newCharacter, characterUrl, identities, activePersonaId, phoneIdentitySetting, worldbook, presetSections, apiChannels, toolService, relay, roleWake, senseSettings, activeApiId, connection, connectionMessage, chatError, generatingIds, temperature, topP, memoryLength, maxTokens, streaming, chatLayout, filmCardEnabled, statusTheme, uiFontScale, uiFontWeight, chatFontSize, chatTextColor, chatNarrationColor, chatQuoteColor, chatBaseColor, chatTheme, chatBackgroundFrost, chatWallpapers, wallpaperUploads, wallpaperStorageError, wallpaperHydrationReady, petEnabled, petVariant, customThemes, defaultThemePresetId, globalMemoryApi, memoryConfigs, memoryEntries, memoryState, memoryError, memoryApiKeyVisible, autoCharacterMemoryNotice, cardManagerCharacterId, importState, importError, pendingImport, newConversationSourceId, composerCanExpand, persistenceReady, storageUsage, appDataUsage, compressingContext, chatWindowAnchors, memoryCleanupUndo, wallpaperLight, appDataBusy, diagnosticsOpen, scheduleEnabled,
  ]
  const chatRows = useMemo(() => page !== 'chat' ? null : renderedChatMessages.map((message, offset) => withTakeoutNotices(message, (() => { const row = contextSummaryBoundary > 0 && chatWindowStart + offset === contextSummaryBoundary && contextSummaryBoundary < messages.length ? [<div key="context-summary-divider" className="context-summary-divider" role="note">以上 {contextSummaryBoundary} 条已在后台整理进上下文摘要</div>, renderChatMessage(message)] : renderChatMessage(message); const at = activeConversation?.phone && showPhoneTimeDivider(messages[chatWindowStart + offset - 1], message) ? messageTime(message) : undefined; return at === undefined || row === null ? row : [<div key={`time-${message.id}`} className="phone-time-divider" role="note">{phoneTimeLabel(at)}</div>, row] })())),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  chatRowsDeps)

  const frostSource = useMemo<FrostSource | null>(() => (displayAppearance.theme.mode === 'frostnote' || displayAppearance.theme.mode === 'ember' || displayAppearance.theme.mode === 'rosearcana') && (page === 'chat' || page === 'persona-window') && !phoneWallActive && currentWallpaperImage
    ? { image: currentWallpaperImage, imageOpacity: shownWallpaper.imageOpacity, baseColor: shownWallpaper.enabled ? shownWallpaper.color : displayAppearance.baseColor, veilColor: shownWallpaper.color, veilOpacity: shownWallpaper.colorOpacity }
    : null, [displayAppearance.theme.mode, page, currentWallpaperImage, shownWallpaper.imageOpacity, shownWallpaper.enabled, shownWallpaper.color, shownWallpaper.colorOpacity, displayAppearance.baseColor, phoneWallActive])
  // v369：磨砂信笺的信纸 / 输入框用壁纸的预模糊副本当自己的背景，不靠 iPhone 上没生效的 backdrop-filter。
  const frostImage = useFrostBackdrop(frostSource, phoneCanvasRef)
  const canvasStyle = {
    ...(frostImage ? { '--frost-img': `url(${JSON.stringify(frostImage)})` } : {}),
    '--ui-font-scale': displayAppearance.uiScale / 100,
    '--ui-font-weight': displayAppearance.uiWeight,
    '--ui-heading-font-weight': Math.min(800, displayAppearance.uiWeight + 100),
    '--chat-font-size': `${displayAppearance.fontSize}px`,
    '--chat-text-color': displayAppearance.textColor,
    '--chat-narration-color': displayAppearance.narrationColor,
    '--chat-quote-color': displayAppearance.quoteColor,
    '--chat-base-color': displayAppearance.baseColor,
    '--liquid-wallpaper-image': currentWallpaperImage ? `url(${JSON.stringify(currentWallpaperImage)})` : 'none',
  } as React.CSSProperties

  return <div className="app-shell"><main ref={phoneCanvasRef} className={`phone-canvas theme-${displayAppearance.theme.mode} ${page === 'chat' || page === 'persona-window' ? 'chat-canvas' : ''}${(page === 'chat' || page === 'persona-window') && currentWallpaperImage ? ` has-wallpaper ${wallpaperLight ? 'wallpaper-light' : 'wallpaper-dark'}` : ''}${frostImage && frostSource ? ' frost-canvas' : ''}`} style={canvasStyle}>
    <svg className="liquid-filter-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id="weijing-liquid-filter" x="-14%" y="-18%" width="128%" height="136%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".012 .018" numOctaves="2" seed="8" result="noise" />
          <feGaussianBlur in="noise" stdDeviation=".42" result="softNoise" />
          <feDisplacementMap in="SourceGraphic" in2="softNoise" scale="18" xChannelSelector="R" yChannelSelector="G" result="refracted" />
          <feColorMatrix in="refracted" type="saturate" values="1.16" />
        </filter>
      </defs>
    </svg>
    <input ref={fileInputRef} className="hidden-file-input" type="file" accept="image/png,.png,application/json,.json" onChange={(event) => handleCharacterFile(event.target.files?.[0])} />
    {backstageNotice && page === 'chat' && activeConversation?.id === backstageNotice.conversationId && <div className="persona-task-toast backstage-toast" role="status"><div><strong>📓 {backstageNotice.name}偷偷写了一篇幕后手记</strong></div><button {...taskToastTap(() => openBackstageNotes(backstageNotice.conversationId))}>去看看</button><button aria-label="关闭手记提示" {...taskToastTap(() => setBackstageNotice(null))}>×</button></div>}
    {taskDueNotices.length > 0 && <div className="persona-task-toast" role="status"><div><strong>⏰ 任务时间到了{taskDueNotices.length > 1 ? ` · 还有 ${taskDueNotices.length - 1} 项` : ''}</strong><small>{taskDueNotices[0].text}</small></div><button {...taskToastTap(() => { const due = taskDueNotices[0]; const persona = getPersonaState().personas.find((item) => item.id === due.personaId && item.enabled); if (persona && characters.some((item) => item.id === persona.characterId) && persona.threads.some((item) => item.id === due.threadId)) { setPersonaState((current) => switchPersonaThread(switchPersona(current, due.personaId), due.personaId, due.threadId)); if (page !== 'persona-window') navigate('persona-window') } setTaskDueNotices((current) => current.slice(1)) })}>查看</button><button aria-label="关闭任务到期提示" {...taskToastTap(() => setTaskDueNotices((current) => current.slice(1)))}>×</button></div>}
    <input ref={conversationTxtInputRef} className="hidden-file-input" type="file" accept="text/plain,.txt" onChange={(event) => { void importConversationTxt(event.target.files?.[0]) }} />
    {page === 'persona-window' && <PersonaWindowPage memoryCleanup={memoryCleanupControls} onRemapCharacterId={remapCharacterId} characters={characters} conversations={conversations} memoryEntries={memoryEntries} identity={phoneIdentity} api={api} apiChannels={apiChannels} memoryApiFor={(characterId) => { const config = memoryConfigs[characterId] || defaultMemoryConfig(); return config.useGlobalApi === false ? config.api : globalMemoryApi }} temperature={temperature} topP={topP} maxTokens={maxTokens} streaming={streaming} memoryLength={memoryLength} historyTokenBudget={historyTokenBudget} globalWorldbook={worldbook} storyProjects={storyProjects} appearanceControls={{ values: displayAppearance, themes: allThemes, wallpaper: displayWallpaper, ready: persistenceReady && wallpaperHydrationReady, upload: wallpaperUploads[wallpaperEditKey], error: wallpaperStorageError, onWallpaperChange: updateChatWallpaper, onWallpaperUpload: (file) => { void uploadChatWallpaper(file) }, onWallpaperReset: resetChatWallpaper }} themeMode={displayAppearance.theme.mode} chatLayout={chatLayout} onBack={goBack} />}
    {page === 'story-projects' && <StoryProjectManager projects={storyProjects} characters={characters} conversations={conversations} identities={identities} api={api} apiChannels={apiChannels} onBack={goBack} onChange={setStoryProjects} />}
    {(page === 'chat' || page === 'persona-window') && <WallpaperLayers key={phoneWallActive ? `phone:${activeConversation?.id}` : wallpaperEditKey} wallpaper={shownWallpaper} avatar={displayAvatar} themeColor={phoneWallActive ? PHONE_WALL_GREY : displayAppearance.baseColor} />}
    {page === 'home' && <section className="home-dashboard">
      <header className="home-heading"><p className="eyebrow">WeiWei Role</p><h1>{pageTitle}</h1><p>选择今天要进入的空间。</p></header>
      <div className="home-entrances">
        <button onClick={() => homeStoryConversation ? openConversation(homeStoryConversation) : continueConversation()}><HomeGlyph kind="chat" /><strong>聊天</strong><small>{homeStoryConversation ? `继续「${homeStoryConversation.title}」` : '开始一段新的共演'}</small><i>›</i></button>
        <button onClick={() => navigate('persona-window')}><HomeGlyph kind="persona" /><strong>人格窗口</strong><small>每个角色一扇独立的窗 · 记忆互不相混</small><i>›</i></button>
        <button onClick={() => navigate('story-projects')}><HomeGlyph kind="story" /><strong>剧本项目</strong><small>{storyProjects.some((project) => project.status === 'active') ? `${storyProjects.filter((project) => project.status === 'active').length} 部戏正在进行` : '组织角色、对话与世界背景'}</small><i>›</i></button>
        <button onClick={() => navigate('characters')}><HomeGlyph kind="characters" /><strong>角色库</strong><small>导入、创建与管理角色</small><i>›</i></button>
        <button onClick={() => navigate('workshop-copilot')}><HomeGlyph kind="workshop" /><strong>AI 工坊助手</strong><small>聊着做卡、改卡 · 会自己翻角色库</small><i>›</i></button>
        <button onClick={() => navigate('group-create')}><HomeGlyph kind="group" /><strong>群聊共演</strong><small>多个角色 · 独立模型 · 共享剧情</small><i>›</i></button>
        <button onClick={() => openPhonePage()}><HomeGlyph kind="phone">{phoneUnread.groups + phoneUnread.dms > 0 && <b className="phone-unread" aria-label={`${phoneUnread.groups + phoneUnread.dms} 条未读`}>{unreadLabel(phoneUnread.groups + phoneUnread.dms)}</b>}</HomeGlyph><strong>小手机</strong><small>{conversations.some((item) => item.phone) ? `${conversations.filter((item) => item.phone).length} 个戏外群 · 日常吐槽` : '把角色们拉进群，戏外聊天日常'}</small><i>›</i></button>
        <button onClick={() => useMusicStore.getState().setSheetOpen(true)}><HomeGlyph kind="music" /><strong>一起听歌</strong><small>导入喜欢的歌 · 剧情里他也能听见</small><i>›</i></button>
        <button onClick={() => conversationTxtInputRef.current?.click()}><HomeGlyph kind="import" /><strong>导入对话 TXT</strong><small>惟境 / 伯恩戏剧导出的 TXT，导入成新对话</small><i>›</i></button>
        <button onClick={() => navigate('more')}><HomeGlyph kind="settings" /><strong>设置</strong><small>API、模型、身份与应用</small><i>›</i></button>
      </div>
      <footer className="home-version"><span>惟境 {APP_VERSION}</span><button type="button" onClick={() => void safeUpdate()}>检查更新</button></footer>
    </section>}

    {page === 'characters' && <><BackHeader title="角色库" onBack={characterSelectionMode ? closeCharacterSelection : goBack} /><section className="content-stack"><div className="section-heading"><div><h2>{characterSelectionMode ? '选择角色' : '全部角色'}</h2><p>{characterSelectionMode ? `已选择 ${selectedCharacterIds.length} 个角色` : '支持 Tavern PNG · Card V2/V3'}</p></div><div className="library-actions">{characterSelectionMode ? <button className="library-manage-button active" onClick={closeCharacterSelection}>完成</button> : <><button className="workshop-entry-button" onClick={() => navigate('character-workshop')}>✦ AI 工坊</button><button onClick={() => navigate('create')}>＋ 新建</button><button className="library-manage-button" onClick={() => { setCharacterSelectionMode(true); setSelectedCharacterIds([]) }}>管理</button></>}</div></div><div className="character-search"><span>⌕</span><input value={characterQuery} onChange={(event) => setCharacterQuery(event.target.value)} placeholder="搜索名字、作者或标签" />{characterQuery && <button onClick={() => setCharacterQuery('')}>×</button>}</div>{characterSelectionMode && <div className="character-bulk-toolbar"><button onClick={toggleAllFilteredCharacters} disabled={!filteredCharacters.length}>{allFilteredCharactersSelected ? '取消全选' : characterQuery.trim() ? '全选结果' : '全选'}</button><span>已选 {selectedCharacterIds.length}</span><button onClick={() => openLibrarySheet(selectedCharacterIds)} disabled={!selectedCharacterIds.length}>分组</button><button className="danger" onClick={deleteSelectedCharacters} disabled={!selectedCharacterIds.length}>删除所选</button></div>}{importState === 'reading' && <div className="import-notice">正在解析角色卡、世界书与正则…</div>}{importState === 'error' && <div className="import-notice error">{importError}</div>}{(() => {
      const sections = groupLibraryCharacters(filteredCharacters)
      const searching = Boolean(characterQuery.trim())
      if (sections.length === 1 && sections[0].key === '__ungrouped__') return sections[0].items.map((item) => <CharacterCard key={item.id} item={item} />)
      return sections.map((section) => {
        const collapsed = !searching && collapsedLibraryGroups.includes(section.key)
        return <div className="library-group" key={section.key}>
          <div className="library-group-head"><button className={`library-group-header${collapsed ? ' collapsed' : ''}`} aria-expanded={!collapsed} onClick={() => toggleLibraryGroup(section.key)}><strong>{section.name}</strong><span>{section.items.length} 张</span><i>›</i></button>{section.key !== '__ungrouped__' && <button className="library-group-edit" onClick={() => openGroupEditor(section.name)}>成员</button>}</div>
          {!collapsed && section.items.map((item) => <CharacterCard key={item.id} item={item} />)}
        </div>
      })
    })()}{filteredCharacters.length === 0 && <div className="library-empty">没有找到匹配的角色。</div>}</section></>}

    {page === 'create' && <><BackHeader title="新建角色" onBack={goBack} action={<button className="text-button" onClick={createCharacter}>保存</button>} /><section className="content-stack form-stack"><button className="drop-zone compact" onClick={() => fileInputRef.current?.click()}><span className="drop-plus">＋</span><strong>{importState === 'reading' ? '正在读取角色卡…' : '从文件导入角色卡'}</strong><small>支持带元数据的 PNG 与 JSON</small></button><div className="url-import-card"><div><strong>从 URL 导入角色卡</strong><small>粘贴 PNG 或 JSON 角色卡直链</small></div><div><input type="url" value={characterUrl} onChange={(event) => setCharacterUrl(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); handleCharacterUrl() } }} placeholder="https://…/character.png" /><button onClick={handleCharacterUrl} disabled={!characterUrl.trim() || importState === 'reading'}>{importState === 'reading' ? '读取中' : '导入'}</button></div></div>{importState === 'error' && <div className="import-notice error">{importError}</div>}<div className="form-divider"><span>或者手动创建</span></div><label className="avatar-upload-row"><span className="avatar-upload-preview">{newCharacter.avatar ? <img src={newCharacter.avatar} alt="" /> : '＋'}</span><span><strong>角色头像</strong><small>选择照片并自动裁成方形</small></span><input type="file" accept="image/*" onChange={async (event) => { const file = event.target.files?.[0]; if (file) setNewCharacter({ ...newCharacter, avatar: await imageThumbnail(file) }); event.currentTarget.value = '' }} /></label><label>角色名称<input value={newCharacter.name} onChange={(e) => setNewCharacter({ ...newCharacter, name: e.target.value })} placeholder="例如：霍烬" /></label><label>一句话简介<input value={newCharacter.tagline} onChange={(e) => setNewCharacter({ ...newCharacter, tagline: e.target.value })} /></label><label>角色设定<textarea rows={7} value={newCharacter.description} onChange={(e) => setNewCharacter({ ...newCharacter, description: e.target.value })} /></label><label>开场白<textarea rows={4} value={newCharacter.greeting} onChange={(e) => setNewCharacter({ ...newCharacter, greeting: e.target.value })} /></label><label>标签<input value={newCharacter.tags} onChange={(e) => setNewCharacter({ ...newCharacter, tags: e.target.value })} placeholder="慢热，守护，剧情向" /></label><button className="primary-button full" onClick={createCharacter}>创建并保存</button></section></>}

    {page === 'character-workshop' && <CharacterWorkshop channels={apiChannels} referenceMemory={workshopRefMemory} characters={characters} defaultChannelId={activeApiId} loadCharacterId={workshopLoadId} onLoadedCharacter={() => setWorkshopLoadId('')} userName={globalIdentity.name} onBack={goBack} onAvatar={imageThumbnail} onExport={(character) => downloadJson(`${character.name}-character-card-v3.json`, exportableCharacter(character))} onSave={(character) => { localStorage.removeItem('weijing.characterWorkshop'); addImportedCharacter(character) }} onUpdate={(character) => { setCharacters((current) => current.map((item) => item.id === character.id ? { ...character, libraryGroup: item.libraryGroup, libraryRole: item.libraryRole, libraryGroupSource: item.libraryGroupSource, libraryGroupOptOut: item.libraryGroupOptOut, characterMemory: item.characterMemory } : item)); setActiveId(character.id); replacePage('character-detail') }} />}
    {page === 'workshop-copilot' && <CharacterWorkshop mode="window" onOpenDraft={() => navigate('character-workshop')} referenceMemory={workshopRefMemory} channels={apiChannels} characters={characters} defaultChannelId={activeApiId} loadCharacterId={workshopLoadId} onLoadedCharacter={() => setWorkshopLoadId('')} userName={globalIdentity.name} onBack={goBack} onAvatar={imageThumbnail} onExport={(character) => downloadJson(`${character.name}-character-card-v3.json`, exportableCharacter(character))} onSave={(character) => { localStorage.removeItem('weijing.characterWorkshop'); addImportedCharacter(character) }} onUpdate={(character) => { setCharacters((current) => current.map((item) => item.id === character.id ? { ...character, libraryGroup: item.libraryGroup, libraryRole: item.libraryRole, libraryGroupSource: item.libraryGroupSource, libraryGroupOptOut: item.libraryGroupOptOut, characterMemory: item.characterMemory } : item)); setActiveId(character.id); replacePage('character-detail') }} />}

    {page === 'phone' && <><BackHeader title={phoneDraft?.editingId ? '小手机群设置' : '小手机'} onBack={leavePhonePage} action={phoneDraft?.editingId ? <button className="text-button" onClick={savePhoneGroup}>保存</button> : undefined} /><section className="content-stack phone-page">
      {!phoneDraft && <PhoneStatusWidget />}
      {!phoneDraft && <PhoneIdentitySettings value={phoneIdentitySetting} resolved={phoneIdentity} onChange={changePhoneIdentity} onAvatarFile={(file) => imageThumbnail(file, 192)} />}
      {!phoneDraft && <PhoneWebSettings />}
      {!phoneDraft && <PhoneAutoSettingsCard status={phoneAutoStatus} />}
      {!phoneDraft && <PhonePointsCard members={[...new Set(conversations.filter((item) => item.phone && !item.phone.dm).flatMap((item) => item.participantIds || []))].map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))} />}
      {!phoneDraft && <div className="phone-tabs" role="tablist"><button role="tab" aria-selected={phoneTab === 'groups'} className={phoneTab === 'groups' ? 'active' : ''} onClick={() => setPhoneTab('groups')}>群聊{phoneUnread.groups > 0 && <b className="phone-unread inline">{unreadLabel(phoneUnread.groups)}</b>}</button><button role="tab" aria-selected={phoneTab === 'dms'} className={phoneTab === 'dms' ? 'active' : ''} onClick={() => setPhoneTab('dms')}>私聊{phoneUnread.dms > 0 && <b className="phone-unread inline">{unreadLabel(phoneUnread.dms)}</b>}</button><button role="tab" aria-selected={phoneTab === 'moments'} className={phoneTab === 'moments' ? 'active' : ''} onClick={() => setPhoneTab('moments')}>论坛</button><button role="tab" aria-selected={phoneTab === 'gifts'} className={phoneTab === 'gifts' ? 'active' : ''} onClick={() => setPhoneTab('gifts')}>🎁 礼物</button><button role="tab" aria-selected={phoneTab === 'shop'} className={phoneTab === 'shop' ? 'active' : ''} onClick={() => setPhoneTab('shop')}>🏪 商店</button><button role="tab" aria-selected={phoneTab === 'schedule'} className={phoneTab === 'schedule' ? 'active' : ''} onClick={() => setPhoneTab('schedule')}>📅 日程</button></div>}
      {!phoneDraft && phoneTab === 'gifts' && <PhoneGifts groups={conversations.filter((item) => item.phone && !item.phone.dm).map((item) => ({ id: item.id, title: phoneGroupDisplayTitle(item.title, item.participantIds?.length || 0), memberIds: item.participantIds || [], updatedAt: item.updatedAt }))} members={[...new Set(conversations.filter((item) => item.phone && !item.phone.dm).flatMap((item) => item.participantIds || []))].map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))} onSend={sendPhoneGift} />}
      {!phoneDraft && phoneTab === 'shop' && <PhoneShop userName={phoneIdentity.name} onGranted={(order) => setCharacters((current) => current.map((item) => item.id === order.buyerId ? addWishPoolLine(item, grantedWishLine(order, phoneIdentity.name), phoneIdentity.name) : item))} members={[...new Set(conversations.filter((item) => item.phone && !item.phone.dm).flatMap((item) => item.participantIds || []))].map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))} />}
      {!phoneDraft && phoneTab === 'schedule' && scheduleEnabled && <PhoneSchedule characters={[...new Set(conversations.filter((item) => item.phone).flatMap((item) => item.participantIds || [item.characterId]))].map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))} api={api} onClose={() => setPhoneTab('groups')} />}
      {!phoneDraft && phoneTab === 'moments' && <Forum characters={characters} conversations={conversations} userName={phoneIdentity.name} userAvatar={phoneIdentity.avatar} api={api} seed={momentSeed} onSeedUsed={clearMomentSeed} onSaveToMemory={saveMomentToMemory} onThreadsChange={handleForumChange} onShare={shareForumToChat} onUserPost={noticeForumPost} altChoices={forumAltChoices(conversations)} />}
      {!phoneDraft && phoneTab === 'dms' && <>
        <div className="privacy-note">一对一私聊：TA 看得到自己所在群最近的聊天和论坛，可以私下跟你吐槽；群里的人看不到私聊。</div>
        {(() => {
          const memberIds = [...new Set(conversations.filter((item) => item.phone && !item.phone.dm).flatMap((item) => item.participantIds || []))]
          if (!memberIds.length) return <div className="privacy-note">先建一个小手机群，群里的人就能私聊了。</div>
          const dmOf = (id: string) => conversations.filter((item) => item.phone?.dm && item.participantIds?.[0] === id).sort((a, b) => b.updatedAt - a.updatedAt)[0]
          return memberIds.map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))
            .sort((a, b) => (dmOf(b.id)?.updatedAt || 0) - (dmOf(a.id)?.updatedAt || 0))
            .map((character) => {
              const dm = dmOf(character.id)
              const last = dm?.messages[dm.messages.length - 1]?.text
              return <button key={character.id} className="phone-group-row phone-dm-row" onClick={() => openPhoneDm(character.id)}>
                {character.avatar ? <img src={character.avatar} alt="" /> : <i>{character.name.slice(-1)}</i>}
                <strong>{character.name}</strong>{scheduleEnabled && dm && (() => { const line = scheduleContextLine(findSchedule(character.id, beijingDate()) || ({ charId: character.id, date: beijingDate(), items: [], createdAt: Date.now() } as DaySchedule)); const state = line.replace(/^【你的日程】现在\d{2}:\d{2}，/, '').replace(/；下一项.*$/, '').replace(/。$/, ''); return state ? <small className="phone-dm-schedule-state">{state}</small> : null })()}<span>{last ? stickerPreviewText(last).replace(/<[^>]+>/g, ' ').slice(0, 36) : '还没私聊过，点开说第一句'}</span>
                {dm && phoneUnreadCount(dm) > 0 && <b className="phone-unread">{unreadLabel(phoneUnreadCount(dm))}</b>}
              </button>
            })
        })()}
      </>}
      {!phoneDraft && phoneTab === 'groups' && <>
        <div className="privacy-note">戏外日常群：角色们知道自己是惟境里的角色，你是陪他们对戏、演女主的人。回复会按完整正文连贯显示，可以 @ 谁就谁回，也会有人自然接话。</div>
        {conversations.filter((item) => item.phone && !item.phone.dm).sort((a, b) => b.updatedAt - a.updatedAt).map((item) => {
          const names = (item.participantIds || []).map((id) => characters.find((character) => character.id === id)?.name).filter(Boolean).join('、')
          const last = item.messages[item.messages.length - 1]?.text || '还没有消息，去说第一句吧'
          const cover = item.phone?.avatar || characters.find((character) => character.id === item.participantIds?.[0])?.avatar
          return <button key={item.id} className="phone-group-row has-avatar" onClick={() => openConversation(item)}>{cover ? <img src={cover} alt="" /> : <i>{item.title.slice(0, 1)}</i>}<strong>{activeNotice(item.phone?.notice) ? '📌 ' : ''}{shownTitle(item)}</strong><small>{names}</small><span>{stickerPreviewText(last).slice(0, 36)}</span>{phoneUnreadCount(item) > 0 && <b className="phone-unread">{unreadLabel(phoneUnreadCount(item))}</b>}</button>
        })}
        <button className="library-sheet-save" onClick={() => setPhoneDraft({ title: '', memberIds: [], bindings: {} })}>＋ 新建小手机群</button>
      </>}
      {phoneDraft && <>
        <label className="group-title-field">群名<input value={phoneDraft.title} maxLength={40} onChange={(event) => setPhoneDraft({ ...phoneDraft, title: event.target.value })} placeholder="例如：亲密关系重大过错整改中心" /></label>
        <div className="phone-group-avatar-field">
          {phoneDraft.avatar ? <img src={phoneDraft.avatar} alt="" /> : <i>默认</i>}
          <div><strong>群头像</strong><small>{phoneDraft.avatar ? phoneDraft.avatarCollage ? '成员拼图 · 换人或换头像会自动更新' : '已设置' : '默认用第一个成员的头像'}</small></div>
          <label className="soft-button">相册<input type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void squareAvatarFromFile(file).then((avatar) => setPhoneDraft((draft) => draft ? { ...draft, avatar, avatarCollage: false } : draft)).catch(() => window.alert('这张图读不出来，换一张试试。')) }} /></label>
          <button type="button" className="soft-button" disabled={!phoneDraft.memberIds.length} onClick={() => void collageAvatar(phoneDraft.memberIds.map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))).then((avatar) => setPhoneDraft((draft) => draft ? { ...draft, avatar, avatarCollage: true } : draft)).catch(() => window.alert('成员头像拼不出来，换个头像或用相册图试试。'))}>拼成员</button>
          {phoneDraft.avatar && <button type="button" className="soft-button" onClick={() => setPhoneDraft({ ...phoneDraft, avatar: undefined, avatarCollage: false })}>默认</button>}
        </div>
        <label className="group-title-field phone-notice-field">群公告<textarea rows={2} maxLength={200} value={phoneDraft.noticeText || ''} onChange={(event) => setPhoneDraft({ ...phoneDraft, noticeText: event.target.value })} placeholder="例如：今天谁再锁我手机，直接投票踢出" /></label>
        {(phoneDraft.noticeText || '').trim() && <div className="phone-notice-hours">{(phoneDraft.noticeHours ?? -1) < 0 && phoneDraft.editingId && activeNotice(conversations.find((item) => item.id === phoneDraft.editingId)?.phone?.notice)?.text === (phoneDraft.noticeText || '').trim() ? <small>{noticeRemaining(activeNotice(conversations.find((item) => item.id === phoneDraft.editingId)?.phone?.notice)?.until)} · 重选时长会重新计时</small> : <small>挂多久</small>}<div>{NOTICE_DURATIONS.map((option) => <button key={option.hours} type="button" className={((phoneDraft.noticeHours ?? -1) < 0 ? (phoneDraft.editingId && activeNotice(conversations.find((item) => item.id === phoneDraft.editingId)?.phone?.notice)?.text === (phoneDraft.noticeText || '').trim() ? -1 : 24) : phoneDraft.noticeHours) === option.hours ? 'active' : ''} onClick={() => setPhoneDraft({ ...phoneDraft, noticeHours: option.hours })}>{option.label}</button>)}</div></div>}
        <div className="settings-group toggle-row phone-group-toggle"><div><strong>允许角色退群</strong><small>关掉后角色不会被告知能退群，写了【退群】也不生效</small></div><button type="button" role="switch" aria-checked={phoneDraft.allowQuit !== false} aria-label="允许角色退群" className={`switch ${phoneDraft.allowQuit !== false ? 'on' : ''}`} onClick={() => setPhoneDraft({ ...phoneDraft, allowQuit: phoneDraft.allowQuit === false })}><span /></button></div>
        <div className="settings-group toggle-row phone-group-toggle"><div><strong>允许投票踢人</strong><small>关掉后不会发起踢人投票，【踢人】标签直接隐藏</small></div><button type="button" role="switch" aria-checked={phoneDraft.allowKick !== false} aria-label="允许投票踢人" className={`switch ${phoneDraft.allowKick !== false ? 'on' : ''}`} onClick={() => setPhoneDraft({ ...phoneDraft, allowKick: phoneDraft.allowKick === false })}><span /></button></div>
        <div className="settings-group toggle-row phone-group-toggle"><div><strong>论坛动态同步</strong><small>你在论坛发新帖时群里出一行提醒；群友回话时知道最近 24 小时论坛上谁说了什么（更早的帖子靠语义召回想起来）</small></div><button type="button" role="switch" aria-checked={phoneDraft.forumSync !== false} aria-label="论坛动态同步" className={`switch ${phoneDraft.forumSync !== false ? 'on' : ''}`} onClick={() => setPhoneDraft({ ...phoneDraft, forumSync: phoneDraft.forumSync === false })}><span /></button></div>
        <div className="settings-group toggle-row phone-group-toggle"><div><strong>允许角色转发论坛</strong><small>角色可以把论坛帖子或楼层转进群里当证据，关掉后【转发论坛】标签直接隐藏</small></div><button type="button" role="switch" aria-checked={phoneDraft.allowForumShare !== false} aria-label="允许角色转发论坛" className={`switch ${phoneDraft.allowForumShare !== false ? 'on' : ''}`} onClick={() => setPhoneDraft({ ...phoneDraft, allowForumShare: phoneDraft.allowForumShare === false })}><span /></button></div>
        <div className="settings-group toggle-row phone-group-toggle"><div><strong>接力裁判</strong><small>群友说完一句，按点名、问句、互怼、话题决定下一个谁接；可以来回拌几句，没人该接就停。你一说话就打断重新判定。关掉回到以前的随机接话</small></div><button type="button" role="switch" aria-checked={!phoneDraft.relayOff} aria-label="接力裁判" className={`switch ${!phoneDraft.relayOff ? 'on' : ''}`} onClick={() => setPhoneDraft({ ...phoneDraft, relayOff: !phoneDraft.relayOff })}><span /></button></div>
        {!phoneDraft.relayOff && <div className="settings-group toggle-row phone-group-toggle phone-relay-max"><div><strong>接力上限</strong><small>你不说话时，群友最多连着说几句（{RELAY_MIN}–{RELAY_MAX_LIMIT}）；@ 到的人不受限</small></div><div className="phone-relay-stepper"><button type="button" className="soft-button" aria-label="接力上限减一" disabled={(phoneDraft.relayMax ?? RELAY_DEFAULT_MAX) <= RELAY_MIN} onClick={() => setPhoneDraft({ ...phoneDraft, relayMax: clampRelayMax((phoneDraft.relayMax ?? RELAY_DEFAULT_MAX) - 1) })}>－</button><b aria-label="接力上限">{phoneDraft.relayMax ?? RELAY_DEFAULT_MAX}</b><button type="button" className="soft-button" aria-label="接力上限加一" disabled={(phoneDraft.relayMax ?? RELAY_DEFAULT_MAX) >= RELAY_MAX_LIMIT} onClick={() => setPhoneDraft({ ...phoneDraft, relayMax: clampRelayMax((phoneDraft.relayMax ?? RELAY_DEFAULT_MAX) + 1) })}>＋</button></div></div>}
        <div className="privacy-note">选至少两张角色卡。每张卡可以绑定最多三段自己演过的对话，他的剧情摘要和记忆会带进群里（绑得越多，每轮发给模型的字越多）；所有成员的人设与世界观会自动拼进这个群的综合世界观，之后可在聊天设置里修改。</div>
        <div className="phone-member-list">{phoneMembersPool.map((character) => {
          const selected = phoneDraft.memberIds.includes(character.id)
          const candidates = phoneBindingCandidates(conversations, character.id)
          return <div key={character.id} className={`phone-member${selected ? ' selected' : ''}`}>
            <button className="phone-member-toggle" aria-pressed={selected} onClick={() => togglePhoneMember(character.id)}><i>{selected ? '✓' : ''}</i>{character.avatar ? <img src={character.avatar} alt="" /> : <span>{character.name.slice(-1)}</span>}<strong>{character.name}</strong><small>{character.libraryGroup || character.tagline}</small></button>
            {selected && (() => {
              const extras = phoneDraft.moreBindings?.[character.id] || []
              const slots = [phoneDraft.bindings[character.id] || '', ...extras]
              const setSlot = (index: number, value: string) => {
                if (index === 0) { setPhoneDraft({ ...phoneDraft, bindings: { ...phoneDraft.bindings, [character.id]: value } }); return }
                const next = [...extras]
                if (value) next[index - 1] = value; else next.splice(index - 1, 1)
                setPhoneDraft({ ...phoneDraft, moreBindings: { ...(phoneDraft.moreBindings || {}), [character.id]: next } })
              }
              const unused = candidates.filter((item) => !slots.includes(item.id))
              const admin = (phoneDraft.admins || []).includes(character.id)
              return <div className="phone-binding-group">
                <button type="button" className={`phone-admin-toggle${admin ? ' active' : ''}`} aria-pressed={admin} onClick={() => setPhoneDraft({ ...phoneDraft, admins: admin ? (phoneDraft.admins || []).filter((id) => id !== character.id) : [...(phoneDraft.admins || []), character.id] })}>{admin ? '✓ 管理员（能踢人、禁言）' : '设为管理员'}</button>
                {slots.map((value, index) => <label key={index} className="phone-binding">{index === 0 ? '绑定过往对话' : `再绑一段（${index + 1}）`}<select value={value} onChange={(event) => setSlot(index, event.target.value)}><option value="">{index === 0 ? '不绑定' : '移除这段'}</option>{candidates.filter((item) => item.id === value || !slots.includes(item.id)).map((item) => <option key={item.id} value={item.id}>{item.title}（{item.messages.length} 条）</option>)}</select></label>)}
                {slots[0] && slots.length < PHONE_MAX_BINDINGS && unused.length > 0 && <button type="button" className="phone-binding-add" onClick={() => setPhoneDraft({ ...phoneDraft, moreBindings: { ...(phoneDraft.moreBindings || {}), [character.id]: [...extras, unused[0].id] } })}>＋ 再绑一段剧情</button>}
              </div>
            })()}
          </div>
        })}</div>
        <button className="library-sheet-save" onClick={savePhoneGroup}>{phoneDraft.editingId ? '保存' : `建群（${phoneDraft.memberIds.length} 人）`}</button>
      </>}
    </section></>}
    {page === 'group-create' && <><BackHeader title="新建群聊" onBack={goBack} action={<span className="saved-label">{groupDraft.participantIds.length + (groupDirectorDraft.enabled ? 1 : 0)} 位成员</span>} /><section className="content-stack group-create-page"><label className="group-title-field">群聊名称<input value={groupDraft.title} onChange={(event) => setGroupDraft({ ...groupDraft, title: event.target.value })} placeholder="例如：雨夜重逢" /></label>
      <article className={`director-template-card ${groupDirectorDraft.enabled ? 'enabled' : ''}`}>
        <div className="director-template-heading"><div><strong>内置共演导演</strong><small>每个群聊生成独立导演与私有世界书</small></div><button className={groupDirectorDraft.enabled ? 'toggle active' : 'toggle'} onClick={() => setGroupDirectorDraft((current) => ({ ...current, enabled: !current.enabled }))}><i /></button></div>
        {groupDirectorDraft.enabled && <><div className="director-boundaries"><span>不演用户</span><span>不演独立卡</span><span>只演 NPC 与剧情</span></div><button className="director-edit-link" onClick={openDraftDirectorEditor}><div><strong>{groupDirectorDraft.directorName || '共演厅·旁白导演'}</strong><small>{groupDirectorDraft.worldBackground.trim() || groupDirectorDraft.plotThreads.trim() ? '资料已填写，可继续修改' : '填写世界、NPC、秘密和剧情阶段'}</small></div><i>›</i></button><MemberApiBinding channels={apiChannels} channelId={groupDirectorDraft.apiId || api.id} modelName={groupDirectorDraft.modelName || (apiChannels.find((item) => item.id === groupDirectorDraft.apiId)?.modelName || api.modelName)} onChannelChange={(apiId) => setGroupDirectorDraft((current) => ({ ...current, apiId, modelName: apiChannels.find((item) => item.id === apiId)?.modelName || '' }))} onModelChange={(modelName) => setGroupDirectorDraft((current) => ({ ...current, modelName }))} /></>}
      </article>
      <div className="privacy-note">{groupDirectorDraft.enabled ? '选择至少一张独立角色卡；导演会自动作为另一位成员加入。每张独立卡仍使用自己的人设、世界书、记忆和模型。' : '选择至少两位角色。每位角色会使用自己的角色卡、世界书、美化和长期记忆。'}</div><div className="group-member-list">{characters.filter((character) => character.creator !== '惟境内置导演模板').map((character) => {
      const selected = groupDraft.participantIds.includes(character.id)
      const channelId = groupDraft.apiIds[character.id] || api.id
      const channel = apiChannels.find((item) => item.id === channelId) || api
      return <article className={selected ? 'selected' : ''} key={character.id}><button className="group-member-toggle" onClick={() => setGroupDraft((current) => ({ ...current, participantIds: selected ? current.participantIds.filter((id) => id !== character.id) : [...current.participantIds, character.id], apiIds: { ...current.apiIds, [character.id]: current.apiIds[character.id] || api.id }, modelNames: { ...current.modelNames, [character.id]: current.modelNames[character.id] || api.modelName } }))}><CharacterPortrait item={character} /><div><strong>{character.name}</strong><small>{character.tagline}</small></div><span>{selected ? '✓' : '＋'}</span></button>{selected && <MemberApiBinding channels={apiChannels} channelId={channel.id} modelName={groupDraft.modelNames[character.id] || channel.modelName} onChannelChange={(nextChannelId) => { const nextModelName = apiChannels.find((item) => item.id === nextChannelId)?.modelName || ''; setGroupDraft((current) => ({ ...current, apiIds: { ...current.apiIds, [character.id]: nextChannelId }, modelNames: { ...current.modelNames, [character.id]: nextModelName } })) }} onModelChange={(modelName) => setGroupDraft((current) => ({ ...current, modelNames: { ...current.modelNames, [character.id]: modelName } }))} />}</article>
    })}</div><button className="primary-button full" disabled={groupDraft.participantIds.length < (groupDirectorDraft.enabled ? 1 : 2)} onClick={openGroupGreetingPicker}>下一步：选择开场白</button></section></>}

    {page === 'director-template' && <DirectorTemplateEditor value={directorEditorTarget === 'conversation' ? (activeConversation?.directorConfig || createDirectorTemplateConfig()) : groupDirectorDraft} existing={directorEditorTarget === 'conversation'} contextLabel={directorEditorTarget === 'conversation-new' ? '当前对话升级' : undefined} submitLabel={directorEditorTarget === 'conversation-new' ? '添加导演并保留当前剧情' : undefined} sourceCharacters={directorEditorSourceCharacters} userName={identity.name} api={directorEditorApi} onSaveToLibrary={directorEditorTarget === 'conversation' && persistenceReady ? saveDirectorToLibrary : undefined} onCancel={goBack} onSave={(config) => { if (directorEditorTarget === 'conversation') saveConversationDirector(config); else if (directorEditorTarget === 'conversation-new') addConversationDirector(config); else { setGroupDirectorDraft(config); goBack() } }} />}

    {page === 'import-preview' && pendingImport && <ImportPreview character={pendingImport} onCancel={() => { setPendingImport(null); goBack() }} onConfirm={({ includeBook, includeRegex }) => {
    const character = { ...pendingImport, characterBook: includeBook ? pendingImport.characterBook : undefined, regexScripts: includeRegex ? pendingImport.regexScripts : [] }
      setPendingImport(null)
      addImportedCharacter(character)
    }} />}

    {page === 'character-detail' && <><BackHeader title={activeCharacter.name} onBack={goBack} /><section className="detail-stack"><div className="character-hero"><CharacterPortrait item={activeCharacter} large /><div><p className="eyebrow">{activeCharacter.cardSpecVersion ? `CHARACTER CARD ${activeCharacter.cardSpecVersion}` : 'CHARACTER'}</p><h2>{activeCharacter.name}</h2><p>{activeCharacter.tagline}</p></div></div><div className={`detail-card character-intro-card ${characterIntroExpanded ? 'expanded' : ''}`}><div className="detail-card-heading"><h3>角色简介</h3><button onClick={() => setCharacterIntroExpanded(!characterIntroExpanded)}>{characterIntroExpanded ? '收起⌃' : '展开⌄'}</button></div><p>{activeCharacter.description || '还没有填写角色简介。'}</p><div className="chips left">{activeCharacter.tags.map((tag) => <span key={tag}>{tag}</span>)}</div></div><button className="data-summary-card" onClick={() => navigate('card-data')}><div><strong>角色卡主体与开场白</strong><small>{activeCharacter.alternateGreetings.length + 1} 个开场 · Card {activeCharacter.cardSpecVersion || '本地'}</small></div><span>›</span></button><button className="data-summary-card compact" onClick={() => navigate('card-worldbook')}><div><strong>角色世界书</strong><small>{activeCharacter.characterBook?.entries.length || 0} 条 · 可编辑、启停和调整插入位置</small></div><span>›</span></button><button className="data-summary-card compact" onClick={() => navigate('card-regex')}><div><strong>角色正则与美化</strong><small>{activeCharacter.regexScripts.length} 条 · {activeCharacter.regexScripts.filter((script) => !script.disabled).length} 条启用</small></div><span>›</span></button><div className="detail-card character-private-memory-card"><h3>本会话角色核心记忆</h3><p>只注入当前对话或群聊，目前启用 {activeConversation ? activeCharacterMemory({ ...activeCharacter, characterMemory: memoriesForConversationCharacter(activeConversation, activeCharacter) }).length : activeCharacterMemory(activeCharacter).length} 条；新开剧组不会继承。</p><button className="inline-link" onClick={() => navigate('card-memory')}>管理本会话核心记忆 ›</button></div><div className="detail-card"><h3>当前对话长期记忆</h3><p>这个角色拥有独立记忆库，目前保存 {currentMemories.length} 条记忆。</p><button className="inline-link" onClick={() => navigate('memory')}>管理记忆与总结模型 ›</button></div><div className="detail-card"><h3>开场白</h3><blockquote>{greetingPreview(activeCharacter.greeting)}</blockquote></div><div className="detail-actions">{conversations.some((item) => item.characterId === activeCharacter.id) ? <><button className="primary-button full" onClick={() => continueConversation()}>继续共演</button><button className="secondary-button" onClick={newSession}>选择开场并新建对话</button></> : <button className="primary-button full" onClick={newSession}>选择开场并开始共演</button>}<button className="secondary-button" onClick={() => { setWorkshopLoadId(activeCharacter.id); navigate('character-workshop') }}>✦ 在 AI 工坊里改</button></div></section></>}

    {page === 'card-data' && <CharacterCardManager key={`card-data-${cardManagerCharacter.id}`} character={cardManagerCharacter} onChange={updateCardManagerCharacter} onBack={goBack} {...cardManagerGroupProps} />}
    {page === 'card-worldbook' && <CharacterCardManager key={`card-worldbook-${cardManagerCharacter.id}`} character={cardManagerCharacter} onChange={updateCardManagerCharacter} onBack={goBack} initialSection="worldbook" {...cardManagerGroupProps} />}
    {page === 'card-regex' && <CharacterCardManager key={`card-regex-${cardManagerCharacter.id}`} character={cardManagerCharacter} onChange={updateCardManagerCharacter} onBack={goBack} initialSection="regex" {...cardManagerGroupProps} />}{page === 'card-memory' && <CharacterCardManager key={`card-memory-${cardManagerCharacter.id}`} character={cardManagerCharacter} onChange={updateCardManagerCharacter} onBack={goBack} initialSection="memory" {...cardManagerGroupProps} />}

    {page === 'greeting-picker' && <GreetingPicker character={activeCharacter} userName={identity.name} onCancel={() => { const creatingFromConversation = Boolean(newConversationSourceId); setNewConversationSourceId(null); if (creatingFromConversation) replacePage('chat'); else goBack() }} onConfirm={beginWithGreeting} />}

    {page === 'group-greeting-picker' && <GroupGreetingPicker characters={groupGreetingCharacters} userName={groupGreetingUserName} onCancel={() => { const creatingFromConversation = Boolean(newConversationSourceId); setNewConversationSourceId(null); if (creatingFromConversation) replacePage('chat'); else goBack() }} onConfirm={beginGroupWithGreeting} />}

    {page === 'chat' && <section className={`chat-page${activeConversation?.phone ? ' phone-chat' : ''}${activeConversation?.phone && !activeConversation.phone.dm && activeConversation.phone.theater ? ' pwx-theater-on' : ''}${activeBigTwo ? ' pwx-bigtwo-on' : ''}${activeUndercover ? ' pwx-uc-on' : ''}`}><header className={`chat-header${activeConversation?.phone && isGenerating ? ' pwx-typing-head' : ''}`}><button className="icon-button drawer-trigger" aria-label="打开对话列表" onClick={() => setDrawer('left')}>{activeConversation?.phone ? <svg className="pwx-back-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" /></svg> : '☰'}</button><button className="chat-identity" onClick={() => navigate('character-detail')}>{activeConversation?.phone?.avatar ? <img src={activeConversation.phone.avatar} alt="" /> : activeCharacter.avatar ? <img src={activeCharacter.avatar} alt="" /> : <span>{activeCharacter.name.slice(-1)}</span>}<div><strong>{activeConversation?.kind === 'group' ? shownTitle(activeConversation) : activeCharacter.name}</strong><small>{isGenerating ? '正在回应…' : (activeConversation ? shownTitle(activeConversation) : '') || `${identity.name} · 沉浸共演中`}</small></div></button>{activeConversation?.phone ? <button className="more-button" aria-label="聊天信息" onClick={() => setPhoneModesOpen(true)}>•••{!activeConversation.phone.dm && heldIds(activeConversation.phone.holding).some((id) => activeConversation.phone!.holding![id].apply) ? <i className="pwx-more-dot" aria-label="有入群申请" /> : !activeConversation.phone.dm && hasNewPhoneWishes(activeConversation.phone.wishes, activeConversation.phone.wishesSeenAt) ? <i className="pwx-more-dot" aria-label="愿望板有新愿望" /> : null}</button> : <button className="more-button" aria-label="打开聊天设置" onClick={() => setDrawer('right')}>•••</button>}</header>{activeConversation?.phone && !activeConversation.phone.dm && activeConversation.phone.theater && <PhoneTheaterBanner theater={activeConversation.phone.theater} castNames={activeConversation.phone.theater.castIds.map((id) => characters.find((item) => item.id === id)?.name || '某人')} onOpen={() => { const theaterId = activeConversation.phone!.theater!.id; stageMinimizedRef.current.delete(theaterId); setStageView({ conversationId: activeConversation.id, theaterId }) }} />}{activeBigTwo && activeConversation && <PhoneBigTwoBanner state={activeBigTwo} userName={identityFor(activeConversation).name} stacked={Boolean(activeConversation.phone?.theater)} onOpen={() => setBigTwoViewId(activeConversation.id)} />}{activeUndercover && activeConversation && <PhoneUndercoverBanner state={activeUndercover} userName={identityFor(activeConversation).name} stacked={Boolean(activeConversation.phone?.theater)} onOpen={() => setUndercoverViewId(activeConversation.id)} />}{activeConversation?.phone && !stageView && (() => { const entries = takeoutTick ? takeoutPinEntries(activeConversation.messages, Date.now()) : []; return entries.length ? <TakeoutPin entries={entries} stacked={(activeConversation.phone.theater && !activeConversation.phone.dm ? 1 : 0) + (activeBigTwo || activeUndercover ? 1 : 0)} onJump={jumpToTakeout} onReceive={receiveTakeout} /> : null })()}{activeConversation?.phone && !stageView && danmaku.conversationId === activeConversation.id && <PhoneDanmakuLayer items={danmaku.items} onDone={(id) => setDanmaku((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }))} />}{activeConversation?.phone && phoneModesOpen && <PhoneChatInfo key={`chat-info-${activeConversation.id}`} memoryTables={{ on: memoryTablesActive(activeConversation), rows: memoryTableRowCount(activeConversation.memoryTables ? normalizeMemoryTables(activeConversation.memoryTables) : undefined), onToggle: () => toggleMemoryTablesFor(activeConversation.id), onOpen: () => { setPhoneModesOpen(false); navigate('memory-tables') } }} onPeek={activeConversation.phone.dm && activeConversation.participantIds?.[0] ? () => { setPhoneModesOpen(false); setPhonePeekFor(activeConversation.id) } : undefined} altSection={activeConversation.phone.dm ? undefined : <PhoneAltSection alts={readPhoneAlts(activeConversation.phone.alts)} selfName={phoneIdentity.name} takenNames={[phoneIdentity.name, ...(activeConversation.participantIds || []).map((id) => characters.find((item) => item.id === id)?.name || '')].filter(Boolean)} speakingAs={currentPhoneAlt(activeConversation.phone)?.id} onSave={(alt) => savePhoneAltFor(activeConversation.id, alt)} onRemove={(altId) => removePhoneAltFor(activeConversation.id, altId)} onSpeakAs={(altId) => setPhoneSpeakingAs(activeConversation.id, altId)} />} title={shownTitle(activeConversation)} dm={Boolean(activeConversation.phone.dm)} members={(activeConversation.participantIds?.length ? activeConversation.participantIds : [activeConversation.characterId]).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item)).map((item) => ({ id: item.id, name: item.name, avatar: item.avatar }))} notice={activeNotice(activeConversation.phone.notice)} onSaveNotice={(text, hours) => { const id = activeConversation.id; const now = Date.now(); setConversations((list) => list.map((item) => item.id === id && item.phone ? { ...item, phone: { ...item.phone, notice: text ? { text, at: now, until: hours > 0 ? now + hours * 3600000 : null } : undefined } } : item)) }} onClose={() => setPhoneModesOpen(false)} onSearch={() => { setPhoneModesOpen(false); navigate('chat-search') }} onRequestPreview={() => { setPhoneModesOpen(false); setRequestPreviews([]); navigate('request-preview', 'right') }} onGroupSettings={activeConversation.phone.dm ? undefined : () => { setPhoneModesOpen(false); openPhonePage(activeConversation) }} onChatSettings={() => { setPhoneModesOpen(false); setDrawer('right') }} onWallpaper={() => { setPhoneWallStatus(''); setPhoneWallFor(activeConversation.id); void ensurePhoneWalls() }} wallpaperLabel={phoneWallLabel(activeConversation.id)} mutedIds={activeConversation.phone.dm ? [] : mutedIds(activeConversation.phone.mutes)} adminIds={activeConversation.phone.dm ? [] : phoneAdminIds(activeConversation.phone.admins, activeConversation.participantIds)} held={activeConversation.phone.dm ? [] : heldIds(activeConversation.phone.holding).map((id) => { const item = activeConversation.phone!.holding![id]; const who = characters.find((character) => character.id === id); return { id, name: who?.name || '某人', avatar: who?.avatar, at: item.at, reason: item.reason, applying: Boolean(item.apply) } })} onPullBack={(id) => rejoinPhoneMember(activeConversation.id, id)} onPurge={(id) => purgePhoneHeld(activeConversation.id, id)} onMember={activeConversation.phone.dm ? undefined : (member) => setPhoneMuteFor({ conversationId: activeConversation.id, id: member.id, name: member.name })} models={phoneInfoModels(activeConversation)} {...(activeConversation.phone.dm ? {} : { wishes: readPhoneWishes(activeConversation.phone.wishes), wishesSeenAt: activeConversation.phone.wishesSeenAt, onWishesSeen: () => { const id = activeConversation.id; const now = Date.now(); setConversations((list) => list.map((item) => item.id === id && item.phone ? { ...item, phone: { ...item.phone, wishesSeenAt: now } } : item)) }, onWishStatus: (wishId: string, status: PhoneWishStatus) => { const id = activeConversation.id; setConversations((list) => list.map((item) => item.id === id && item.phone ? { ...item, phone: { ...item.phone, wishes: setPhoneWishStatus(item.phone.wishes, wishId, status) } } : item)) }, onWishRemove: (wishId: string) => { const id = activeConversation.id; setConversations((list) => list.map((item) => item.id === id && item.phone ? { ...item, phone: { ...item.phone, wishes: removePhoneWish(item.phone.wishes, wishId) } } : item)) }, onWishRecheck: () => recheckPhoneWishes(activeConversation.id), onWishAct: (wish: PhoneWish) => { setPhoneModesOpen(false); if (readPhoneTheater(activeConversation.phone?.theater)) { flashPhoneToast('已经有一场小剧场在演了，先落幕'); return } setTheaterSheet({ conversationId: activeConversation.id, ...theaterDraftFromWish(wish, activeConversation.participantIds || []) }) } })} />}{activeConversation?.phone?.dm && phonePeekFor === activeConversation.id && (() => { const peekId = activeConversation.participantIds?.[0]; const peekWho = characters.find((item) => item.id === peekId); if (!peekWho) return null; const peekConvId = activeConversation.id; return <PhonePeek key={`peek-${peekConvId}`} charId={peekWho.id} name={peekWho.name} avatar={peekWho.avatar} contactAvatars={Object.fromEntries([...characters.map((item) => [item.name, item.avatar] as const), [phoneIdentity.name, phoneIdentity.avatar] as const])} onGenerate={(onPhase) => generatePhonePeek(peekConvId, onPhase)} onClose={() => setPhonePeekFor(null)} /> })()}{activeConversation?.phone && phoneWallFor === activeConversation.id && <PhoneWallpaperPage walls={phoneWalls} conversationId={activeConversation.id} ready={phoneWallReady} status={phoneWallStatus} onPick={(scope, file) => void pickPhoneWall(scope, activeConversation.id, file)} onSet={(scope, wall) => storePhoneWalls(setPhoneWall(phoneWallLoad.current.walls, scope, activeConversation.id, wall))} onDim={(scope, dim) => dimPhoneWall(scope, activeConversation.id, dim)} onClose={() => setPhoneWallFor(null)} />}{chatError && <div className="chat-error" role="alert"><button className="chat-error-action" onClick={() => navigate(chatErrorIsPlot ? 'temporary-plot' : 'api')}><span>{chatErrorIsPlot ? '剧情安排提示' : '连接提示'}</span>{chatError}<i>{chatErrorIsPlot ? '查看幕后安排 ›' : '前往 API 设置 ›'}</i></button>{chatErrorIsPlot && activeConversation?.temporaryPlot && <button className="chat-error-end-plot" onClick={() => { const id = activeConversation.id; setConversations((current) => current.map((item) => item.id === id ? { ...item, temporaryPlot: undefined, updatedAt: Date.now() } : item)); setChatError('') }}>已落实，结束安排</button>}<button className="chat-error-close" aria-label="关闭提示" title="关闭提示" onClick={() => setChatError('')}>×</button></div>}<div ref={messageListRef} className="message-list" onScroll={() => { phoneLongPress.cancel(); updateChatJump() }} {...(activeConversation?.phone ? phoneLongPress.handlers : {})}>{earlierChatCount > 0 && <button type="button" className="chat-load-earlier" onClick={loadEarlierChatMessages}>加载更早 {earlierChatCount} 条</button>}{chatRows}<div ref={messageListLayoutMarkerRef} className="message-list-layout-marker" aria-hidden="true" /><div className="message-list-tail" aria-hidden="true" /></div>{(chatJump.up || chatJump.down) && <nav className={`chat-jump-controls ${chatJump.visible ? 'visible' : ''}`} aria-label="快速浏览对话" aria-hidden={!chatJump.visible}>{chatJump.up && <button tabIndex={chatJump.visible ? 0 : -1} onClick={() => jumpChat('top')} aria-label="回到对话顶部">↑</button>}{chatJump.down && <button tabIndex={chatJump.visible ? 0 : -1} onClick={() => jumpChat('bottom')} aria-label="跳到最新消息">↓</button>}</nav>}<div ref={composerDockRef} className={`${composerExpanded ? 'composer has-expanded' : 'composer'}${composerCanExpand ? ' can-expand' : ''}${pendingImages.length || imageBusy ? ' has-images' : ''}${activeConversation?.phone && quoteDraft?.conversationId === activeConversation.id ? ' has-quote' : ''}${activeConversation?.phone ? ` pwx-composer${draft.trim() || pendingImages.length || isGenerating ? ' pwx-ready' : ''}${phoneEmojiOpen ? ' pwx-emoji-open' : ''}${phoneHoldTalk ? ' pwx-hold-mode' : ''}` : ''}`}>{(pendingImages.length > 0 || imageBusy) && <div className="composer-images" aria-label="待发送图片">{pendingImages.map((image) => <div key={image.id}><img src={image.dataUrl} alt="" role="button" aria-label="查看大图" onClick={(event) => { event.stopPropagation(); setViewerImage(image) }} /><button type="button" aria-label="移除图片" onClick={() => setPendingImages((current) => current.filter((item) => item.id !== image.id))}>×</button></div>)}{imageBusy && <span className="composer-images-busy">处理中…</span>}</div>}{activeConversation?.phone && quoteDraft?.conversationId === activeConversation.id && <div className="composer-quote" aria-label="引用回复"><span><b>{quoteDraft.author}：</b>{quoteDraft.text}</span><button type="button" aria-label="取消引用" onClick={() => setQuoteDraft(null)}>×</button></div>}{activeConversation?.phone && phoneDictation.state.active && <div className={`pwx-dictation${phoneDictation.state.cancel ? ' is-cancel' : ''}`} role="status" aria-live="polite"><div className="pwx-dictation-bubble"><p>{phoneDictation.state.text || <i className="pwx-dictation-wave" aria-hidden="true">{Array.from({ length: 21 }, (_, index) => <b key={index} style={{ animationDelay: `${(index % 7) * 0.09}s` }} />)}</i>}</p></div><small className="pwx-dictation-tip">{phoneDictation.state.cancel ? '松开手指，取消' : '松手 转文字'}</small><div className="pwx-dictation-zones" aria-hidden="true"><span className="is-cancel-zone">取消</span><span className="is-text-zone">松开 转文字</span></div><div className="pwx-dictation-arc" aria-hidden="true" /></div>}{activeConversation?.phone && <button type="button" className="pwx-key pwx-voice-key" aria-label={phoneHoldTalk ? '切换到键盘输入' : '切换到按住说话'} aria-pressed={phoneHoldTalk} onClick={() => { setPhoneEmojiOpen(false); if (phoneHoldTalk) { setPhoneHoldTalk(false); window.requestAnimationFrame(() => composerRef.current?.focus()) } else { composerRef.current?.blur(); setPhoneHoldTalk(true) } }}>{phoneHoldTalk ? <svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12" /><path d="M8.5 11h1.2M12.4 11h1.2M16.3 11h1.2M8.5 14.5h1.2M12.4 14.5h1.2M16.3 14.5h1.2M10.5 18h7" /></svg> : <svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12" /><path d="M11 10.5a5 5 0 0 1 0 7M14.5 8a8.5 8.5 0 0 1 0 12" /><circle cx="8.4" cy="14" r="1.1" fill="currentColor" stroke="none" /></svg>}</button>}{activeConversation?.phone && phoneHoldTalk && <button type="button" className={`pwx-hold-talk${phoneDictation.state.active ? ' is-holding' : ''}`} aria-label="按住说话，松开把字放进输入框" {...phoneDictation.handlers}>{phoneDictation.state.active ? '松开 结束' : '按住 说话'}</button>}<button className="composer-plus" aria-label="打开输入工具" onClick={() => { setPhoneEmojiOpen(false); setComposerToolsOpen(true) }}>{replyHelperState === 'generating' ? '…' : '＋'}</button><textarea ref={composerRef} rows={1} enterKeyHint={activeConversation?.phone ? 'send' : undefined} onKeyDown={(event) => { if (!activeConversation?.phone || event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return; event.preventDefault(); if (showStop && !draft.trim() && !pendingImages.length) return; void sendMessage() }} onPaste={onPhoneComposerPaste} onFocus={() => { if (phoneEmojiOpen) setPhoneEmojiOpen(false) }} value={draft} onChange={(event) => { const value = event.target.value; setDraft(value); if (activeConversation?.phone) touchPhoneBurst(); if (activeConversation?.kind === 'group' && /[@＠]$/.test(value) && value.length > draft.length) { event.currentTarget.blur(); setMentionPickerOpen(true) } }} placeholder={replyHelperState === 'generating' ? 'AI 帮答正在起草…' : isGenerating && !activeConversation?.phone ? '可以先写下一条，停止后再发送' : activeConversation?.phone ? phoneAltNow ? `以「${phoneAltNow.name}」的身份说点什么……` : '说点什么……' : groupReplyMode === 'specified' && activeConversation?.kind === 'group' ? '输入 @ 选择回答的角色……' : '写下你的回应……'} />{activeConversation?.phone && <button type="button" className="pwx-key pwx-emoji-key" aria-label="表情" aria-pressed={phoneEmojiOpen} onClick={() => { composerRef.current?.blur(); setPhoneEmojiOpen((open) => !open) }}><svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12" /><circle cx="10" cy="11.5" r="1.2" fill="currentColor" stroke="none" /><circle cx="18" cy="11.5" r="1.2" fill="currentColor" stroke="none" /><path d="M9 16.5c2.6 3 7.4 3 10 0" /></svg></button>}{activeConversation?.phone && phoneEmojiOpen && <PhoneStickerPanel stickers={phoneStickers} loaded={phoneStickerLoad.current.state === 'ok'} onSend={(item) => sendPhoneSticker({ name: item.name, favId: item.id })} onSendNoto={(code) => { const noto = PHONE_NOTO.find((item) => item[0] === code); if (noto) sendPhoneSticker({ name: noto[1], noto: noto[0] }) }} onAddFiles={(files) => void addPhoneStickers(files)} onEdit={(item) => void editPhoneSticker(item)} onPaste={() => void pastePhoneClipboard()} onPickEmoji={(emoji) => setDraft((current) => current + emoji)} onBackspace={() => setDraft((current) => Array.from(current).slice(0, -1).join(''))} />}{composerCanExpand && <button className="composer-expand" aria-label="展开长消息编辑器" title="展开编辑" onClick={() => setComposerExpanded(true)}><ExpandCornersIcon direction="out" size={20} /></button>}<button className={`send-button ${showStop ? 'stop' : ''}`} aria-label={showStop ? '停止生成' : '发送'} onClick={() => showStop && activeConversation ? abortConversation(activeConversation.id) : sendMessage()}>{showStop ? '■' : activeConversation?.phone ? '发送' : '↑'}</button></div>{/* v491：key 不能跟同级的 PhoneChatInfo 一样（v490 两个都用 activeConversation.id → React 同级重复 key，聊天信息页每次重画叠一层、点不动返回不了）；聊天信息开着时不画圆点。 */}{activeConversation?.phone && !activeConversation.phone.dm && phoneAltsHere.length > 0 && !phoneModesOpen && <PhoneAltFloat key={`alt-float-${activeConversation.id}`} alts={phoneAltsHere} currentId={phoneAltNow?.id} selfName={phoneIdentity.name} selfAvatar={phoneIdentity.avatar} onPick={pickPhoneAltHere} />}{activeConversation?.phone && phoneToast && <div className="pwx-toast" role="status">{phoneToast}</div>}{composerExpanded && <div className="composer-expanded-layer" role="dialog" aria-modal="true" aria-label="长消息编辑器"><header><button className="expanded-collapse" aria-label="收起编辑器" onClick={() => { setComposerExpanded(false); window.requestAnimationFrame(() => composerRef.current?.focus()) }}><ExpandCornersIcon direction="in" size={20} /></button><div><strong>长消息编辑</strong><small>{draft.length} 字 · 草稿实时保留</small></div><button className="expanded-tools" aria-label="打开输入工具" onClick={() => setComposerToolsOpen(true)}>＋</button></header><textarea ref={expandedComposerRef} value={draft} onChange={(event) => { const value = event.target.value; setDraft(value); if (activeConversation?.phone) touchPhoneBurst(); if (activeConversation?.kind === 'group' && /[@＠]$/.test(value) && value.length > draft.length) { event.currentTarget.blur(); setMentionPickerOpen(true) } }} placeholder={replyHelperState === 'generating' ? 'AI 帮答正在起草…' : '在这里慢慢写完整段落……'} /><footer><button className="expanded-done" onClick={() => { setComposerExpanded(false); window.requestAnimationFrame(() => composerRef.current?.focus()) }}>收起</button><button className={showStop ? 'expanded-send stop' : 'expanded-send'} disabled={!draft.trim() && !pendingImages.length && !isGenerating} onClick={() => { if (showStop && activeConversation) { abortConversation(activeConversation.id); return } setComposerExpanded(false); void sendMessage() }}>{showStop ? '停止生成' : '发送'}</button></footer></div>}</section>}

    {page === 'more' && <><BackHeader title="设置" onBack={goBack} /><section className="settings-stack compact-settings">{[[['API 连接', 'api'], ['用户身份', 'identity']], [['模型设置', 'model'], ['模型预设', 'preset'], ['全局世界书', 'worldbook'], ['长记忆', 'memory']], [['回收站', 'trash'], ['使用说明', 'help'], ['应用设置', 'settings']]].map((group, index) => <div className="settings-group" key={index}>{group.map(([label, target]) => <button key={label} onClick={() => navigate(target as Page)}><span>{label}</span><span>›</span></button>)}</div>)}<UpdateCard /></section></>}

    {page === 'api' && <ApiSettingsPage api={api} channels={apiChannels} connection={connection} connectionMessage={connectionMessage} onApiChange={updateApiChannel} onSelectChannel={selectApiChannel} onAddChannel={addApiChannel} onDeleteChannel={deleteApiChannel} onConnectionReset={resetApiConnection} onBack={goBack} onTest={testConnection} replyHelperChannelName={(apiChannels.find((item) => item.id === replyHelperApiId) || api).name} replyHelperModelName={replyHelperModelName || (apiChannels.find((item) => item.id === replyHelperApiId) || api).modelName} onOpenReplyHelper={() => navigate('reply-helper-api')} semanticRecallLabel={getSemanticState().config.enabled ? `已开启 · ${getSemanticState().config.model}` : '未开启'} onOpenSemanticRecall={() => navigate('semantic-recall')} />}
    {page === 'semantic-recall' && <SemanticRecallPage channels={apiChannels} onBack={goBack} />}
    {page === 'reply-helper-api' && <ReplyHelperSettingsPage channels={apiChannels} channelId={(apiChannels.find((item) => item.id === replyHelperApiId) || api).id} modelName={replyHelperModelName || (apiChannels.find((item) => item.id === replyHelperApiId) || api).modelName} onChannelChange={setReplyHelperApiId} onModelChange={setReplyHelperModelName} onBack={goBack} />}

    {page === 'identity' && scopedConversation?.phone && <><BackHeader title="小手机里的我" onBack={goBack} action={<span className="saved-label">自动保存</span>} /><section className="content-stack"><PhoneIdentitySettings value={phoneIdentitySetting} resolved={phoneIdentity} onChange={changePhoneIdentity} onAvatarFile={(file) => imageThumbnail(file, 192)} defaultOpen /></section></>}
    {page === 'identity' && !scopedConversation?.phone && <PersonaPage identities={identities} selectedId={identity.id} isBound={Boolean(scopedConversation?.personaId && !scopedConversation.phone)} onSelect={selectIdentity} onAdd={addIdentity} onDelete={deleteIdentity} onUpdate={updateIdentity} onBack={goBack} />}
    {page === 'worldbook' && <EditablePage title="世界书" value={worldbook} onChange={setWorldbook} onBack={goBack} />}
    {page === 'chat-search' && activeConversation && <ChatSearchPage key={`chat-search-${activeConversation.id}`} conversation={activeConversation} onBack={goBack} onJump={jumpToMessage} onBookmark={updateBookmark} authorName={(message) => message.role === 'user' ? phoneAuthorName(message, identity.name, activeConversation.phone) : messageCharacterName(message, activeConversation)} />}
    {page === 'request-preview' && activeConversation && <RequestPreviewPage key={`request-preview-${activeConversation.id}`} previews={requestPreviews} lastRequests={[...(lastRequestsRef.current.get(activeConversation.id)?.values() || [])]} onBack={goBack} />}
    {page === 'trash' && <><BackHeader title="回收站" onBack={goBack} action={conversationTrash.length ? <button className="text-button danger-link" onClick={emptyConversationTrash}>清空</button> : undefined} /><section className="settings-stack compact-settings trash-page"><div className="privacy-note"><strong>误删对话先放在这里</strong><br />恢复会带回聊天正文、该对话的长期记忆，以及仍存在的剧本项目绑定。回收站最多保留最近 50 段。</div>{conversationTrash.length === 0 ? <div className="drawer-empty">回收站还是空的。</div> : conversationTrash.map((entry) => { const conversation = entry.conversation; const character = characters.find((item) => item.id === conversation.characterId); return <article className="trash-entry" key={entry.id}><div><strong>{conversation.title}</strong><small>{character?.name || '角色已不在库中'} · 删除于 {new Date(entry.deletedAt).toLocaleString()} · {conversation.messages.length} 条消息</small></div><div className="trash-entry-actions"><button className="soft-button" onClick={() => restoreConversationFromTrash(entry)}>恢复</button><button className="danger-link" onClick={() => permanentlyDeleteConversation(entry)}>彻底删除</button></div></article> })}</section></>}
    {page === 'story-scripts' && activeConversation && <StoryScriptsPage key={`story-scripts-${activeConversation.id}`} conversation={activeConversation} members={conversationMemberIds().map((id) => ({ id, name: characters.find((character) => character.id === id)?.name || id }))} disabled={isGenerating} onChange={(update) => { if (generationControllers.current.has(activeConversation.id)) return; setConversations((current) => current.map((item) => item.id === activeConversation.id ? { ...update(item), updatedAt: Date.now() } : item)) }} onRun={(id) => {
      const source = conversationsRef.current.find((item) => item.id === activeConversation.id)
      if (!source || generationControllers.current.has(source.id)) return '角色正在回复，请完成后再运行。'
      const now = Date.now(); const plotId = crypto.randomUUID()
      const result = runStoryScript(source, id, now, plotId)
      if (result.error) return result.error
      setConversations((current) => current.map((item) => item.id === source.id ? runStoryScript(item, id, now, plotId).conversation : item))
      return result.conversation.temporaryPlot !== source.temporaryPlot ? '脚本已运行。变量已更新，幕后安排已挂好；返回聊天后 @ 接收角色即可。单人聊天直接发送或续演。' : '脚本已运行，变量已更新；没有发送聊天消息。'
    }} onBack={goBack} onPlot={() => navigate('temporary-plot')} onPreview={openRequestPreview} />}
    {page === 'temporary-plot' && activeConversation && <TemporaryPlotPage key={`temporary-plot-${activeConversation.id}`} plot={activeConversation.temporaryPlot} recipients={conversationMemberIds().map((id) => ({ id, name: characters.find((character) => character.id === id)?.name || id }))} onChange={(plot) => setConversations((current) => current.map((item) => item.id === activeConversation.id ? { ...item, temporaryPlot: plot, updatedAt: Date.now() } : item))} templates={plotTemplates} onTemplatesChange={setPlotTemplates} onBack={goBack} imageGeneration={plotImageGeneration} onOpenImageSettings={() => navigate('settings')} />}
    {page === 'story-cameo' && activeConversation && canHostCameos(activeConversation) && (() => {
      const conversationId = activeConversation.id
      const mainCharacter = characters.find((item) => item.id === activeConversation.characterId) || activeCharacter
      const patch = (transform: (item: Conversation) => Conversation) => setConversations((current) => current.map((item) => item.id === conversationId ? { ...transform(item), updatedAt: Date.now() } : item))
      const mainChannel = conversationApiFor(activeConversation, mainCharacter.id, api)
      return <><BackHeader title="拉客串" onBack={goBack} action={<span className="saved-label">自动保存</span>} /><StoryCameoPage
        conversation={activeConversation} main={mainCharacter} characters={characters} userName={identity.name}
        renderApi={(cameo) => <><MemberApiBinding channels={apiChannels} channelId={cameo.apiChannelId || mainChannel.id} modelName={cameo.apiChannelId ? cameo.modelName || apiChannels.find((item) => item.id === cameo.apiChannelId)?.modelName || '' : mainChannel.modelName} onChannelChange={(channelId) => patch((item) => updateCameo(item, cameo.characterId, { apiChannelId: channelId, modelName: apiChannels.find((channel) => channel.id === channelId)?.modelName || '' }))} onModelChange={(modelName) => patch((item) => updateCameo(item, cameo.characterId, { apiChannelId: cameo.apiChannelId || mainChannel.id, modelName }))} /><small className="cameo-hint cameo-api-note">{cameo.apiChannelId ? <>用他自己的渠道 · <button type="button" className="text-button" onClick={() => patch((item) => updateCameo(item, cameo.characterId, { apiChannelId: '' }))}>改回跟{mainCharacter.name}一样</button></> : `默认跟${mainCharacter.name}同一个渠道和模型`}</small></>}
        onAdd={(ids) => patch((item) => addCameos(item, ids))}
        onUpdate={(id, value) => patch((item) => updateCameo(item, id, value))}
        onDismiss={(id) => { patch((item) => dismissCameo(item, id)); if (pendingCameoMessages(activeConversation, id).length >= 2) void extractCameoMemory(conversationId, id) }}
        onRestore={(id) => patch((item) => addCameos(item, [id]))}
        onRemove={(id) => patch((item) => removeCameo(item, id))}
        onMode={(mode) => patch((item) => { const next = { ...item }; if (mode === 'mention') next.cameoReplyMode = 'mention'; else delete next.cameoReplyMode; return next })}
        onExtract={(id) => extractCameoMemory(conversationId, id)}
      /></>
    })()}
    {page === 'story-cameo' && activeConversation && canHostGroupCameos(activeConversation) && (() => {
      // v433 群剧情拉客串：客串者 = 群成员 + 客串标记；渠道就是群成员那份（participantApiIds），默认跟第一位原成员。
      const conversationId = activeConversation.id
      const worldCard = groupCameoWorldCard(activeConversation, characters) || activeCharacter
      const memberNames = groupOriginalMemberIds(activeConversation).map((id) => characters.find((item) => item.id === id)?.name).filter(Boolean) as string[]
      const patch = (transform: (item: Conversation) => Conversation) => setConversations((current) => current.map((item) => item.id === conversationId ? { ...transform(item), updatedAt: Date.now() } : item))
      const hostChannel = conversationApiFor(activeConversation, worldCard.id, api)
      const setApi = (id: string, channelId: string, modelName: string) => patch((item) => ({ ...item, participantApiIds: { ...(item.participantApiIds || {}), [id]: channelId }, participantModelNames: { ...(item.participantModelNames || {}), [id]: modelName } }))
      return <><BackHeader title="拉客串" onBack={goBack} action={<span className="saved-label">自动保存</span>} /><StoryCameoPage
        conversation={activeConversation} main={worldCard} characters={characters} userName={identity.name} group={{ title: shownTitle(activeConversation), memberNames }}
        renderApi={(cameo) => { const channel = conversationApiFor(activeConversation, cameo.characterId, api); const own = Boolean(activeConversation.participantApiIds?.[cameo.characterId]) && (channel.id !== hostChannel.id || channel.modelName !== hostChannel.modelName); return <><MemberApiBinding channels={apiChannels} channelId={channel.id} modelName={channel.modelName} onChannelChange={(channelId) => setApi(cameo.characterId, channelId, apiChannels.find((item) => item.id === channelId)?.modelName || '')} onModelChange={(modelName) => setApi(cameo.characterId, channel.id, modelName)} /><small className="cameo-hint cameo-api-note">{own ? <>用他自己的渠道 · <button type="button" className="text-button" onClick={() => setApi(cameo.characterId, hostChannel.id, hostChannel.modelName)}>改回跟{worldCard.name}一样</button></> : `默认跟${worldCard.name}同一个渠道和模型（也可以在 成员 → 添加 / 配置 API 里改）`}</small></> }}
        onAdd={(ids) => patch((item) => addGroupCameos(item, ids, { apiId: hostChannel.id, modelName: hostChannel.modelName }))}
        onUpdate={(id, value) => patch((item) => updateCameo(item, id, value))}
        onDismiss={(id) => { patch((item) => dismissGroupCameo(item, id)); if (pendingCameoMessages(activeConversation, id).length >= 2) void extractCameoMemory(conversationId, id) }}
        onRestore={(id) => patch((item) => addGroupCameos(item, [id], { apiId: hostChannel.id, modelName: hostChannel.modelName }))}
        onRemove={(id) => patch((item) => removeGroupCameo(item, id))}
        onMode={() => undefined}
        onExtract={(id) => extractCameoMemory(conversationId, id)}
      /></>
    })()}
    {page === 'theater-world' && activeConversation && <EditablePage title="本剧场世界观背景" value={activeConversation.theaterWorldBackground || ''} onChange={(value) => setConversations((current) => current.map((item) => item.id === activeConversation.id ? { ...item, theaterWorldBackground: value, updatedAt: Date.now() } : item))} onBack={goBack} fieldLabel="本剧场共用背景与人物关系" description={`这份设定只属于“${activeConversation.title}”。本剧场里的所有角色和 NPC 都会读取；切换到其他对话或群聊时不会带过去。`} note="自动保存并随本剧场独立存放。角色各自的人设、世界书与长期记忆仍会叠加生效。" placeholder="填写本剧场的时代与地点、公共背景、人物关系、共同经历、势力结构和所有成员必须知道的事实……" />}
    {page === 'preset' && <PresetEditor sections={presetSections} onChange={setPresetSections} onBack={goBack} />}

    {page === 'memory' && <>
      <BackHeader title={`${activeCharacter.name} · 长记忆`} onBack={goBack} action={<button className="soft-button" onClick={() => updateMemoryConfig({ ...defaultMemoryConfig(), api: currentMemoryConfig.api, useGlobalApi: currentMemoryConfig.useGlobalApi })}>恢复默认</button>} />
      <section className="settings-stack memory-settings">
        <div className="memory-character-banner"><div className="character-art"><span>{activeCharacter.name.slice(-1)}</span><i>✦</i></div><div><strong>独立记忆库</strong><small>仅属于 {activeCharacter.name}，不会与其他角色混用</small></div></div>
        <div className="memory-api-mode"><div><strong>记忆 API 来源</strong><small>未单独填写时会自动沿用当前聊天渠道，需要时可为当前角色单独覆盖。</small></div><div><button className={currentMemoryConfig.useGlobalApi !== false ? 'active' : ''} onClick={() => updateMemoryConfig({ useGlobalApi: true })}>全局默认</button><button className={currentMemoryConfig.useGlobalApi === false ? 'active' : ''} onClick={() => updateMemoryConfig({ useGlobalApi: false, api: currentMemoryConfig.api.apiKey ? currentMemoryConfig.api : { ...globalMemoryApi } })}>当前角色独立</button></div></div>
        <button className="memory-api-row" onClick={() => navigate('memory-api')}><div><strong>{memoryUsesChatFallback ? '当前聊天渠道（自动沿用）' : currentMemoryConfig.useGlobalApi === false ? '当前角色独立 API' : '全局默认记忆 API'}</strong><small>{currentMemoryApi.modelName || '未设置模型'} · {memoryUsesChatFallback ? '自动沿用当前聊天配置' : currentMemoryApi.apiKey ? '已配置' : '未填写密钥'}</small></div><span>›</span></button>
        <div className="settings-group range-group"><RangeRow label="自动总结" hint={`每 ${currentMemoryConfig.autoEvery} 条消息总结一次，0 为禁用`} value={currentMemoryConfig.autoEvery} min={0} max={200} step={10} onChange={(value) => updateMemoryConfig({ autoEvery: value })} /><RangeRow label="记忆上限" hint={`最多保留 ${currentMemoryConfig.maxEntries} 条长期记忆`} value={currentMemoryConfig.maxEntries} min={100} max={3000} step={100} onChange={(value) => updateMemoryConfig({ maxEntries: value })} /></div>
        <div className="settings-group toggle-row"><div><strong>自动提炼角色核心记忆</strong><small>长记忆总结后，自动记录已发生、已完成、已查明的事实；线索和进行中事项不会录入。</small></div><button className={'switch ' + (currentMemoryConfig.autoCharacterMemory !== false ? 'on' : '')} onClick={() => updateMemoryConfig({ autoCharacterMemory: currentMemoryConfig.autoCharacterMemory === false })}><span /></button></div>
        {activeConversation && <div className="settings-group toggle-row"><div><strong>表格记忆（本对话）</strong><small>{activeConversation.memoryTablesOff ? '已关：不更新、不带给模型，已有的表还留着。' : `随长记忆总结一起更新人物现状 / 关系 / 约定与伏笔 / 物品，每轮带给模型当「此刻状态」。现在 ${memoryTableRowCount(activeConversation.memoryTables ? normalizeMemoryTables(activeConversation.memoryTables) : undefined)} 行。`}</small></div><button className={'switch ' + (activeConversation.memoryTablesOff ? '' : 'on')} onClick={() => toggleMemoryTablesFor(activeConversation.id)}><span /></button></div>}
        {autoCharacterMemoryNotice?.characterId === activeCharacter.id && <div className="memory-auto-notice">{autoCharacterMemoryNotice.text}</div>}
        {memoryError && <div className="memory-auto-notice">{memoryError}</div>}
        <label className="memory-text-card"><strong>记忆总结提示词</strong><textarea rows={12} value={currentMemoryConfig.summaryPrompt} onChange={(e) => updateMemoryConfig({ summaryPrompt: e.target.value })} /><small>自动保存。点右上“恢复默认”即可应用新的阶段式总结模板；也可直接改成你的专属指令。</small></label>
        <label className="memory-select-card"><strong>记忆注入位置</strong><select value={currentMemoryConfig.injectPosition} onChange={(e) => updateMemoryConfig({ injectPosition: e.target.value })}><option value="none">不注入</option><option value="before-main-prompt">↑ Main Prompt</option><option value="after-main-prompt">↓ Main Prompt</option><option value="before-chat-history">↑ Chat History</option><option value="after-chat-history">↓ Chat History</option><option value="depth-system">@Depth · system</option><option value="depth-user">@Depth · user</option><option value="depth-assistant">@Depth · assistant</option></select></label>
        <label className="memory-text-card"><strong>记忆注入提示词</strong><textarea rows={6} value={currentMemoryConfig.injectPrompt} onChange={(e) => updateMemoryConfig({ injectPrompt: e.target.value })} /><small>使用 {'{{memories}}'} 作为记忆内容占位符。</small></label>
        <div className="privacy-note">记忆会按新增正文分段保存，单次最多处理 100 条，剩余内容留给下一次总结；不再每 12 份自动合并覆盖。召回仍按当前剧情筛选；置顶记忆保留。超过你设置的记忆上限时，最早的普通记忆才会移出。</div><div className="memory-actions"><button className="primary-button full" onClick={() => summarizeMemory()} disabled={memoryState === 'summarizing'}>{memoryState === 'summarizing' ? '正在总结…' : memoryState === 'error' ? '重新尝试总结' : '立即总结当前对话'}</button><button className="secondary-button" onClick={rebuildMemoryFromConversation} disabled={memoryState === 'summarizing'}>从头重新总结本对话</button><button className="secondary-button" onClick={() => navigate('memory-list')}>查看与管理记忆（当前 {currentMemories.length}{archivedMemories.length ? ` · 历史 ${archivedMemories.length}` : ''}）</button>{activeConversation && <button className="secondary-button" onClick={() => navigate('memory-tables')}>🧾 表格记忆（人物 / 关系 / 约定 / 物品）</button>}</div>
      </section>
    </>}

    {page === 'memory-tables' && activeConversation && <><BackHeader title={`${activeConversation.title} · 表格记忆`} onBack={goBack} /><MemoryTablesPage key={activeConversation.id} tables={activeConversation.memoryTables} enabled={memoryTablesActive(activeConversation)} supported kind={memoryTablesKind(activeConversation)} autoEvery={memoryConfigFor(activeConversation.phone || activeConversation.kind === 'group' ? activeConversation.participantIds?.[0] || activeConversation.characterId : activeConversation.characterId).autoEvery} summarizing={memoryState === 'summarizing'} onSummarize={() => summarizeMemory()} onToggle={() => toggleMemoryTablesFor(activeConversation.id)} onChange={(next: MemoryTables) => { const id = activeConversation.id; setConversations((current) => current.map((item) => item.id === id ? { ...item, memoryTables: next } : item)) }} /></>}

    {page === 'memory-api' && <><BackHeader title={currentMemoryConfig.useGlobalApi === false ? `${activeCharacter.name} · 独立记忆 API` : '全局默认记忆 API'} onBack={goBack} action={<span className="saved-label">自动保存</span>} /><section className="content-stack form-stack" data-memory-api-scope={currentMemoryConfig.useGlobalApi === false ? activeCharacter.id : 'global'}><div className="api-status"><span className={selectedMemoryApi.apiKey ? 'ok' : ''}></span><div><strong>{selectedMemoryApi.apiKey ? '记忆接口已配置' : memoryUsesChatFallback ? '当前自动沿用聊天渠道' : '尚未填写密钥'}</strong><small>{currentMemoryConfig.useGlobalApi === false ? `仅覆盖 ${activeCharacter.name}，其他角色仍使用全局接口` : '所有选择“全局默认”的角色与新剧场都会使用此接口'}</small></div></div>{apiChannels.some((channel) => isApiChannelComplete(channel)) && <label>从聊天渠道带入<select value="" onChange={(e) => { const channel = apiChannels.find((item) => item.id === e.target.value); if (!channel) return; updateMemoryApi({ protocol: channel.protocol, baseUrl: channel.baseUrl, apiKey: channel.apiKey, modelName: channel.modelName, maxTokenField: channel.maxTokenField }); saveMemoryChannelName(currentMemoryConfig.useGlobalApi === false ? activeCharacter.id : 'global', channel.name) }}><option value="">选一个已存的渠道…</option>{apiChannels.filter((channel) => isApiChannelComplete(channel)).map((channel) => <option key={channel.id} value={channel.id}>{channel.name || '未命名渠道'} · {channel.modelName}</option>)}</select></label>}<label>API 格式<select value={selectedMemoryApi.protocol || 'openai'} onChange={(e) => updateMemoryApi({ protocol: e.target.value === 'anthropic' ? 'anthropic' : 'openai' })}><option value="openai">OpenAI 兼容</option><option value="anthropic">Anthropic（Claude 原生）</option></select></label><label>Base URL<input value={selectedMemoryApi.baseUrl} onChange={(e) => updateMemoryApi({ baseUrl: e.target.value })} autoCapitalize="none" autoCorrect="off" /></label><label>API Key<div className="secret-input-field"><input type={memoryApiKeyVisible ? 'text' : 'password'} value={selectedMemoryApi.apiKey} onChange={(e) => updateMemoryApi({ apiKey: e.target.value })} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} placeholder="sk-••••••••" /><button type="button" onClick={() => setMemoryApiKeyVisible((visible) => !visible)}>{memoryApiKeyVisible ? '隐藏' : '显示'}</button><button type="button" className="danger" disabled={!selectedMemoryApi.apiKey} onClick={() => updateMemoryApi({ apiKey: '' })}>清除</button></div></label><label>模型名称<input value={selectedMemoryApi.modelName} onChange={(e) => updateMemoryApi({ modelName: e.target.value })} autoCapitalize="none" autoCorrect="off" /></label>{memoryUsesChatFallback && <div className="privacy-note"><strong>当前记忆总结仍可自动沿用聊天渠道。</strong><br />这里显示的是记忆接口自己的配置；清除后不会再被聊天密钥回填到输入框。</div>}<div className="privacy-note">此接口独立于聊天 API。密钥只保存在当前设备，不上传仓库；切回全局接口不会删除当前角色已保存的独立配置。</div></section></>}

    {page === 'backstage-notes' && activeConversation && (() => {
      const book = normalizeBackstageNotebook(activeConversation.backstageNotebook) || { writerIds: [], notes: [] }
      const authorIds = [...new Set([...book.writerIds, ...book.notes.map((note) => note.characterId)])]
      const tab = authorIds.includes(backstageTab) ? backstageTab : authorIds[0] || ''
      const nameOf = (id: string) => characters.find((item) => item.id === id)?.name || '已离开的角色'
      const avatarOf = (id: string) => characters.find((item) => item.id === id)?.avatar
      const notes = book.notes.filter((note) => note.characterId === tab).slice().reverse()
      const conversationId = activeConversation.id
      const updateBook = (change: (current: NonNullable<typeof activeConversation.backstageNotebook>) => NonNullable<typeof activeConversation.backstageNotebook>) => setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, backstageNotebook: change(item.backstageNotebook || { writerIds: [], notes: [] }) } : item))
      return <><BackHeader title="📓 幕后手记" onBack={goBack} /><section className="content-stack backstage-notes-page"><div className="privacy-note">他们演戏时，以戏外群里的自己偷偷写的真心话。每人一本，互相看不到；你回某一篇，他会马上在下面回你，像私聊一样，不影响正文。</div>{authorIds.length > 1 && <div className="backstage-tabs" role="tablist">{authorIds.map((id) => <button key={id} role="tab" aria-selected={id === tab} onClick={() => setBackstageTab(id)}>{avatarOf(id) ? <img src={avatarOf(id)} alt="" /> : <span>{nameOf(id).slice(-1)}</span>}<small>{nameOf(id)}</small><b>{book.notes.filter((note) => note.characterId === id).length}</b></button>)}</div>}{!authorIds.length ? <div className="empty-memory"><span>📓</span><strong>还没人能写</strong><p>回到聊天，在右侧菜单「幕后手记」里勾选谁可以写。</p></div> : !notes.length ? <div className="empty-memory"><span>📓</span><strong>{nameOf(tab)}还没写过</strong><p>{book.writerIds.includes(tab) ? '等哪一轮真戳到他，他就会偷偷写一篇。' : '他现在没被勾选，不会再写。'}</p></div> : notes.map((note: BackstageNote) => <article className={`backstage-note${note.createdAt > backstageSeenSnapshot ? ' unread' : ''}`} key={note.id}><header><strong>{nameOf(note.characterId)}</strong><small>{new Date(note.createdAt).toLocaleString()}</small></header><p>{renderBackstageText(note.text)}</p>{(note.replies || []).map((reply, index) => { const mine = backstageReplyFrom(reply) === 'user'; return <div className={`backstage-reply ${mine ? 'from-user' : 'from-character'}`} key={index}>{renderBackstageText(mine ? reply.text : stripBackstageEcho(reply.text, { noteText: note.text, userReplies: (note.replies || []).slice(0, index).filter((item) => backstageReplyFrom(item) === 'user').map((item) => item.text) }))}{reply.images?.length ? <div className={`backstage-reply-images count-${Math.min(reply.images.length, 3)}`}>{reply.images.map((url, imageIndex) => <button type="button" key={imageIndex} aria-label="查看图片" onClick={() => setViewerImage({ id: `${note.id}-${index}-${imageIndex}`, dataUrl: url, width: 0, height: 0 })}><img src={url} alt="" loading="lazy" decoding="async" /></button>)}</div> : null}</div> })}{note.id in backstageTyping ? <div className="backstage-reply from-character typing" aria-live="polite">{backstageTyping[note.id] || <em>正在输入…</em>}</div> : backstageChatErrors[note.id] ? <div className="backstage-chat-error" role="alert"><span>{backstageChatErrors[note.id]}</span>{backstageNoteAwaitsCharacter(note) && <button type="button" onClick={() => void runBackstageChat(conversationId, note.id)}>重试</button>}</div> : backstageNoteAwaitsCharacter(note) && !note.answered && !backstageChatRunsRef.current.has(note.id) ? <div className="backstage-chat-error quiet"><span>他还没回这句</span><button type="button" onClick={() => void runBackstageChat(conversationId, note.id)}>让他回</button></div> : null}{backstageReplying === note.id ? <div className="backstage-reply-box"><textarea autoFocus rows={5} value={backstageDrafts[note.id] || ''} placeholder={`回${nameOf(note.characterId)}一句…`} onChange={(event) => { const value = event.target.value; setBackstageDrafts((current) => ({ ...current, [note.id]: value })) }} />{((backstageImages[note.id] || []).length > 0 || backstageImageBusy) && <div className="backstage-reply-pending" aria-label="待发送图片">{(backstageImages[note.id] || []).map((url, imageIndex) => <span key={imageIndex}><img src={url} alt="" role="button" aria-label="查看大图" onClick={() => setViewerImage({ id: `pending-${imageIndex}`, dataUrl: url, width: 0, height: 0 })} /><button type="button" aria-label="移除图片" onClick={() => setBackstageImages((current) => ({ ...current, [note.id]: (current[note.id] || []).filter((_, i) => i !== imageIndex) }))}>×</button></span>)}{backstageImageBusy && <em>处理中…</em>}</div>}<div><button type="button" className="backstage-image-button" aria-label="添加图片" disabled={backstageImageBusy || (backstageImages[note.id] || []).length >= BACKSTAGE_REPLY_IMAGE_LIMIT} onClick={() => { backstageImageTargetRef.current = note.id; backstageImageInputRef.current?.click() }}>🖼 图片{(backstageImages[note.id] || []).length ? ` ${(backstageImages[note.id] || []).length}/${BACKSTAGE_REPLY_IMAGE_LIMIT}` : ''}</button><button type="button" onClick={() => setBackstageReplying('')}>取消</button><button type="button" className="send" disabled={backstageImageBusy || note.id in backstageTyping || (!(backstageDrafts[note.id] || '').trim() && !(backstageImages[note.id] || []).length)} onClick={() => { const text = backstageDrafts[note.id] || ''; const images = backstageImages[note.id] || []; const sentAt = Date.now(); const nextBook = replyToBackstageNote(activeConversation.backstageNotebook || { writerIds: [], notes: [] }, note.id, text, sentAt, images); updateBook((current) => replyToBackstageNote(current, note.id, text, sentAt, images)); void runBackstageChat(conversationId, note.id, nextBook); if (window.matchMedia?.('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur(); setBackstageDrafts((current) => ({ ...current, [note.id]: '' })); setBackstageImages((current) => { const { [note.id]: _sent, ...rest } = current; void _sent; return rest }); setBackstageReplying('') }}>发送</button></div></div> : <div className="backstage-note-actions"><button type="button" className="backstage-reply-open" onClick={() => setBackstageReplying(note.id)}>💬 回复</button><button type="button" className="danger-link" onClick={() => { cascadeBackstageDelete(note); updateBook((current) => deleteBackstageNote(current, note.id)) }}>删除</button></div>}</article>)}<input ref={backstageImageInputRef} type="file" multiple hidden onChange={(event) => { const files = Array.from(event.currentTarget.files || []); event.currentTarget.value = ''; void addBackstageImages(backstageImageTargetRef.current, files) }} /></section></>
    })()}
    {page === 'memory-list' && <><BackHeader title={`${activeConversation?.title || activeCharacter.name} · 记忆库`} onBack={goBack} /><section className="content-stack"><div className="privacy-note">这份记忆只属于当前对话。历史改写后，旧分支记忆会保留但不再注入新分支。</div><PersonaChannelStaleCard personaId={activeCharacter.id} personaName={activeCharacter.name} canDelete={(item) => item.source === 'phone' && item.sourceRef.includes(':')} onDelete={(item) => { const [conversationId, entryId] = item.sourceRef.split(':'); setMemoryEntries((current) => ({ ...current, [conversationId]: (current[conversationId] || []).filter((memory) => memory.id !== entryId) })) }} /><MemoryHealthCard cleanup={memoryCleanupControls} input={buildMemoryHealthInput({ conversations, characterIds: characters.map((item) => item.id), memoryEntries, personas: getPersonaState().personas.map((item) => ({ characterId: item.characterId, name: characters.find((entry) => entry.id === item.characterId)?.name || '', memories: item.memories, threads: item.threads })), channelStalePending: pendingChannelStale().length })} />{currentMemories.length === 0 ? <div className="empty-memory"><span>✦</span><strong>{archivedMemories.length ? '当前分支还没有已启用记忆' : '还没有长期记忆'}</strong><p>{archivedMemories.length ? '旧分支记忆仍在下方，确认后可逐条复制回来。' : '返回上一页，配置总结 API 后可立即总结当前对话。'}</p></div> : currentMemories.slice().reverse().map((entry) => <article className={`memory-entry ${entry.pinned ? 'pinned' : ''}`} key={entry.id}><div><strong>{entry.pinned ? '★ 核心 · ' : entry.consolidated ? '阶段整理 · ' : ''}{entry.title}</strong><small>{new Date(entry.createdAt).toLocaleString()} · 来源 {entry.sourceCount} 条消息</small></div><textarea rows={8} value={entry.content} onFocus={() => updateCurrentMemories((entries) => entries.map((item) => item.id === entry.id ? beginMemoryEdit(item) : item))} onBlur={(e) => { const value = e.currentTarget.value; const last = entry.history?.[entry.history.length - 1]; if (last && last.content !== value) cascadePhoneChange(entry, value) }} onChange={(e) => updateCurrentMemories((entries) => entries.map((item) => item.id === entry.id ? { ...item, content: e.target.value } : item))} /><div className="memory-entry-actions"><button className="soft-button" disabled={isMemoryFixedToCharacter(entry)} onClick={() => promoteMemoryToCharacter(entry)}>{isMemoryFixedToCharacter(entry) ? '已固定到角色卡' : '固定到角色卡'}</button><button className="soft-button" onClick={() => updateCurrentMemories((entries) => entries.map((item) => item.id === entry.id ? { ...item, pinned: !item.pinned } : item))}>{entry.pinned ? '取消核心' : '设为核心记忆'}</button><button className="danger-link" onClick={() => { cascadePhoneChange(entry, entry.content, true); updateCurrentMemories((entries) => entries.filter((item) => item.id !== entry.id)) }}>删除</button></div>{entry.history?.length ? <details className="memory-history"><summary>改过 {entry.history.length} 次 · 看旧版</summary>{entry.history.map((version, index) => <div key={`${version.at}-${index}`}><small>{new Date(version.at).toLocaleString()}</small><p>{version.content}</p><button className="soft-button" onClick={() => { const restored = restoreMemoryVersion(entry, index); updateCurrentMemories((entries) => entries.map((item) => item.id === entry.id ? restored : item)); cascadePhoneChange(entry, restored.content) }}>恢复这一版</button></div>)}</details> : null}</article>)}{archivedMemories.length > 0 && <div className="memory-archive-section"><div className="privacy-note"><strong>历史分支记忆（{archivedMemories.length}）</strong><br />这些内容没有被删除，只因对话改写而停止注入。确认仍适用于当前剧情后，可以复制回当前分支，也可以直接固定到角色卡。</div>{archivedMemories.slice().reverse().map((entry) => { const restored = Boolean(entry.id && currentMemories.some((item) => item.restoredFromId === entry.id)); return <article className="memory-entry archived" key={`archived-${entry.historyRevision || 0}-${entry.id}`}><div><strong>历史分支 · {entry.title}</strong><small>{new Date(entry.createdAt).toLocaleString()} · 来源 {entry.sourceCount} 条消息 · 分支版本 {entry.historyRevision || 0}</small></div><textarea rows={8} value={entry.content} readOnly /><div className="memory-entry-actions"><button className="soft-button" disabled={isMemoryFixedToCharacter(entry)} onClick={() => promoteMemoryToCharacter(entry)}>{isMemoryFixedToCharacter(entry) ? '已固定到角色卡' : '固定到角色卡'}</button><button className="soft-button" disabled={restored} onClick={() => restoreArchivedMemory(entry)}>{restored ? '已复制到当前分支' : '复制到当前分支'}</button></div></article> })}</div>}</section></>}

    {page === 'model' && <><BackHeader title="模型设置" onBack={goBack} /><section className="settings-stack compact-settings"><div className="settings-group range-group"><RangeRow label="记忆长度" value={memoryLength} min={10} max={100} step={1} onChange={setMemoryLength} /><RangeRow label="回复令牌限制" hint={`当前最多请求 ${maxTokens} 个输出令牌`} value={maxTokens} min={1000} max={64000} step={1000} onChange={setMaxTokens} /></div><div className="settings-group range-group"><RangeRow label="温度" value={temperature} min={0} max={2} step={0.05} onChange={setTemperature} /><RangeRow label="Top-P" value={topP} min={0} max={1} step={0.05} onChange={setTopP} /></div><div className="settings-group toggle-row"><div><strong>流式传输</strong><small>立即逐字显示回复</small></div><button className={`switch ${streaming ? 'on' : ''}`} onClick={() => setStreaming(!streaming)}><span /></button></div></section></>}
    {page === 'settings' && <><BackHeader title="应用设置" onBack={goBack} /><section className="settings-stack compact-settings"><UpdateCard /><div className="storage-health-card settings-group"><div><strong>本地数据保险库</strong><small>惟境真实数据：{appDataUsage}</small><small>Safari 站点总占用：{storageUsage}（含 PWA 缓存与系统预留，刷新波动不代表聊天重复增长）</small></div><span className="storage-health-action"><button type="button" className="soft-button" disabled={appDataBusy} onClick={() => void measureAppData()}>{appDataBusy ? '计算中…' : '计算'}</button></span></div><div className="settings-group"><button onClick={() => navigate('appearance')}><span>外观 · 自定义主题</span><span>›</span></button><button><span>语言 · 简体中文</span><span>›</span></button><button onClick={() => navigate('font')}><span>字体 · 界面 {uiFontScale}% / 正文 {chatFontSize}px</span><span>›</span></button><button onClick={() => navigate('trash')}><span>回收站 · {conversationTrash.length} 段对话</span><span>›</span></button><button onClick={() => navigate('help')}><span>使用说明 · 常用功能</span><span>›</span></button></div><section className="settings-group toggle-row"><div><strong>📅 角色日程</strong><small>默认开启；角色聊天前按需生成，不定时批量请求。</small></div><button type="button" className={`switch ${scheduleEnabled ? 'on' : ''}`} role="switch" aria-checked={scheduleEnabled} onClick={() => setScheduleEnabled((value) => !value)}><span /></button></section><section className="settings-group plot-image-generation-settings"><div className="drawer-section-title"><strong>幕后配图</strong><small>默认只在你点击“配图”时生成；不会改变幕后文字或剧情请求。</small></div><label>生成策略<select value={plotImageGeneration.mode} onChange={(event) => updatePlotImageGeneration({ mode: event.target.value as PlotImageGenerationConfig['mode'] })}><option value="manual">只在我点“配图”时生成</option><option value="automatic">每轮自动生成</option></select></label><label>图片 Base URL<input value={plotImageGeneration.baseUrl} onChange={(event) => updatePlotImageGeneration({ baseUrl: event.target.value })} placeholder="例如 https://api.openai.com/v1" autoComplete="off" /></label><label>图片模型<input value={plotImageGeneration.model} onChange={(event) => updatePlotImageGeneration({ model: event.target.value })} placeholder="例如 gpt-image-1" autoComplete="off" /></label><label>图片密钥<input type="password" value={plotImageGeneration.apiKey} onChange={(event) => updatePlotImageGeneration({ apiKey: event.target.value })} placeholder="只存本机，不进入备份导出" autoComplete="new-password" /></label><label>图片尺寸<select value={plotImageGeneration.size} onChange={(event) => updatePlotImageGeneration({ size: event.target.value as PlotImageGenerationConfig['size'] })}><option value="1024x1024">1024 × 1024</option><option value="1792x1024">1792 × 1024</option><option value="1024x1792">1024 × 1792</option></select></label><small>图片密钥只存当前设备 localStorage，不进入备份导出或诊断摘要；当前已生成：{todayPlotImageCount} 张。</small></section><section className="settings-group tool-service-settings"><div className="drawer-section-title"><strong>工具服务</strong><small>开聊时读取工具列表；模型需要时可查网页资料。工具结果只用于当前这一轮，不写入长期记忆。</small></div><label>工具服务地址<input value={toolService.url} onChange={(event) => setToolService((current) => ({ ...current, url: event.target.value || DEFAULT_TOOL_SERVICE_URL }))} placeholder={DEFAULT_TOOL_SERVICE_URL} autoCapitalize="none" autoCorrect="off" /></label><label>工具密钥<input type="password" value={toolService.key} onChange={(event) => setToolService((current) => ({ ...current, key: event.target.value }))} placeholder="只存本机 localStorage，不进入备份" autoComplete="new-password" /></label><small>未填写密钥、服务不可用或模型不支持工具时，正常聊天仍会继续。</small></section><section className="settings-group relay-settings"><div className="drawer-section-title"><strong>🌙 锁屏也不断</strong><small>只对主聊天生效；锁屏或切到后台后，中继会继续生成，回来自动接回。配置只存本机，不进备份、同步或诊断。</small></div><label className="toggle-row"><span>启用锁屏中继</span><button type="button" className={`switch ${relay.enabled ? 'on' : ''}`} role="switch" aria-checked={relay.enabled} onClick={() => setRelay((current) => ({ ...current, enabled: !current.enabled }))}><span /></button></label><label>中继地址<input value={relay.url} onChange={(event) => setRelay((current) => ({ ...current, url: event.target.value }))} placeholder="例如 https://relay.example.com" autoCapitalize="none" autoCorrect="off" /></label><label>RELAY_KEY<input type="password" value={relay.key} onChange={(event) => setRelay((current) => ({ ...current, key: event.target.value }))} placeholder="只存本机 localStorage，不进入备份" autoComplete="new-password" /></label><small>中继不可用时会自动回退原来的直连；独立窗口、小手机、群聊和剧场不走中继。</small></section><section className="settings-group role-wake-settings"><div className="drawer-section-title"><strong>自己的小心思</strong><small>默认关闭。聊天后只同步短摘要；打开 App 时取回他决定要发的消息。密钥只存本机。</small></div><label className="toggle-row"><span>启用唤醒</span><button type="button" className={`switch ${roleWake.enabled ? 'on' : ''}`} role="switch" aria-checked={roleWake.enabled} onClick={() => setRoleWake((current) => ({ ...current, enabled: !current.enabled }))}><span /></button></label><label>服务地址<input value={roleWake.url} onChange={(event) => setRoleWake((current) => ({ ...current, url: event.target.value }))} placeholder="例如 https://wake.example.com" autoCapitalize="none" autoCorrect="off" /></label><label>服务密钥<input type="password" value={roleWake.key} onChange={(event) => setRoleWake((current) => ({ ...current, key: event.target.value }))} placeholder="只存本机，不进入备份" autoComplete="new-password" /></label><small>未填写完整或服务暂时不可用时，不影响正常聊天。</small></section><section className="settings-group sense-interaction-settings"><div className="drawer-section-title"><strong>感知互动</strong><small>默认关闭，在主聊天和人格窗口里生效。录音只在本机分析，不上传、不保存；第一次点开动作或吹气时就在这一刻请求 iPhone 权限。</small></div><div className="toggle-row sense-master-row"><div><strong>总开关</strong><small>切到后台会暂停，回到前台恢复。</small></div><button type="button" className={`switch ${senseSettings.enabled ? 'on' : ''}`} role="switch" aria-checked={senseSettings.enabled} onClick={() => { setSenseSettings((current) => ({ ...current, enabled: !current.enabled, permissionMessage: undefined } as SenseSettings)); if (senseSettings.enabled) senseRuntimeRef.current?.pause(); }}><span /></button></div><div className="sense-options">{([['blow','吹气'],['shake','摇晃'],['rotation','转动'],['longPress','长按']] as const).map(([kind,label]) => <label key={kind}><span>{label}</span><button type="button" className={`switch ${senseSettings[kind] ? 'on' : ''}`} role="switch" aria-checked={senseSettings[kind]} onClick={() => void setSenseKind(kind, !senseSettings[kind])}><span /></button></label>)}</div>{(senseSettings as SenseSettings & { permissionMessage?: string }).permissionMessage && <small className="privacy-note">{(senseSettings as SenseSettings & { permissionMessage?: string }).permissionMessage}</small>}</section><BackupCard disabled={!persistenceReady || !wallpaperHydrationReady || generatingIds.length > 0 || memoryState === 'summarizing' || compressingContext || continuityRunningProjectIds.current.size > 0} liveData={withPersonaBackup({ 'weijing.characters': characters, 'weijing.conversations': conversations, 'weijing.conversationTrash': conversationTrash, 'weijing.identities': identities, 'weijing.memoryConfigs': memoryConfigs, 'weijing.memoryEntries': memoryEntries, 'weijing.globalMemoryApi': globalMemoryApi, 'weijing.storyProjects': storyProjects, 'weijing.chatWallpapers': chatWallpapers, 'weijing.chatBackground': '', 'weijing.plotTemplates': plotTemplates })} /><CloudBackupCard disabled={!persistenceReady || !wallpaperHydrationReady || generatingIds.length > 0 || memoryState === 'summarizing' || compressingContext || continuityRunningProjectIds.current.size > 0} liveData={withPersonaBackup({ 'weijing.characters': characters, 'weijing.conversations': conversations, 'weijing.conversationTrash': conversationTrash, 'weijing.identities': identities, 'weijing.memoryConfigs': memoryConfigs, 'weijing.memoryEntries': memoryEntries, 'weijing.globalMemoryApi': globalMemoryApi, 'weijing.storyProjects': storyProjects, 'weijing.chatWallpapers': chatWallpapers, 'weijing.chatBackground': '', 'weijing.plotTemplates': plotTemplates })} />{diagnosticsOpen ? <RuntimeDiagnosticsCard appVersion={APP_VERSION} serviceWorkerVersion={SERVICE_WORKER_VERSION} scope="chat" theme={chatTheme} wallpaper={chatWallpapers.default ? '已设置' : '未设置'} roleId={activeId} personaId={activePersonaId} conversationId={activeConversationId} apiName={api.name} modelName={api.modelName} todayPlotImageCount={todayPlotImageCount} /> : <div className="settings-group"><button type="button" onClick={() => setDiagnosticsOpen(true)}><span>运行状态诊断 · 连通检查</span><span>›</span></button></div>}</section></>}
    {page === 'help' && <><BackHeader title="使用说明" onBack={goBack} /><section className="settings-stack compact-settings help-page"><div className="settings-group"><div className="drawer-section-title"><strong>惟镜怎么用</strong><small>下面都是最常用的操作，照着做就行。数据默认保存在当前设备。</small></div>{[
      ['锁门 / 解锁 / 门禁', '在首页或小手机里打开门相关入口，就能查看、锁门或解锁。门禁提示出现时按页面指引操作；如果门被锁住，先完成解锁再进入。'],
      ['听歌', '聊天里的音乐卡可以直接点播放、暂停和进度条。iPhone 不自动播放时，手动点一下播放即可；音源失效时换一首或换链接。'],
      ['幕后配图与生图设置', '应用设置里的“幕后配图”默认只在你点“配图”时生成，想省钱就保持这个选项。填好 Base URL、模型和密钥后才能生图；密钥只存本机，不进备份。'],
      ['回收站', '误删的对话会先放进回收站，不会立刻消失。打开回收站可以恢复，确认不要了再永久删除。'],
      ['备份导入', '在应用设置底部导出备份，换设备时再选择导入文件。导入前先确认文件来源；密钥等敏感配置不会写进备份，导入后需要在本机重新填写。'],
      ['诊断卡', '诊断卡只显示版本、当前作用域和一些运行状态，不包含聊天正文或密钥。遇到问题时把诊断卡内容和具体操作步骤一起发来，更容易定位。'],
      ['工具设置', '在应用设置里填写工具服务地址和密钥，开聊时模型才会按需查网页。工具结果只服务当前这轮；没填、失败或模型不支持时，普通聊天照常进行。'],
    ].map(([title, text]) => <article className="help-card" key={title}><strong>{title}</strong><p>{text}</p></article>)}</div></section></>}
    {page === 'appearance' && <><BackHeader title="主题与背景" onBack={goBack} action={<button className="soft-button" onClick={() => applyThemePreset(builtInThemes[0])}>恢复默认</button>} /><section className="settings-stack appearance-page compact-settings"><div className="theme-choice-card"><div><strong>主题库</strong><small>每套主题有自己的配色和壁纸，切换主题会一起换过去；点“使用”绑定当前聊天。</small></div><div className="theme-choice-grid">{builtInThemes.map((preset) => <button key={preset.id} className={`${themeMarkId === preset.id ? 'active ' : ''}${preset.mode}`} onClick={() => applyThemePreset(preset)}><i style={{ background: preset.baseColor }} /><span><strong>{preset.name}</strong><small>{themeMarkId === preset.id ? '✓ 当前使用' : '点按使用'}</small></span></button>)}</div>{customThemes.length > 0 && <div className="custom-theme-list">{customThemes.map((preset) => <article key={preset.id} className={themeMarkId === preset.id ? 'active' : ''}><button className="custom-theme-use" onClick={() => applyThemePreset(preset)}><i style={{ background: `linear-gradient(135deg, ${preset.baseColor}, ${preset.textColor})` }} /><span><strong>{preset.name}</strong><small>{themeMarkId === preset.id ? '✓ 当前聊天正在使用' : '使用这个主题'}</small></span></button><div className="custom-theme-actions"><button onClick={() => renameCustomTheme(preset)}>改名</button><button className="danger" onClick={() => deleteCustomTheme(preset)}>删除</button></div></article>)}</div>}<button className="duplicate-theme-button" onClick={duplicateCurrentTheme}>＋ 复制当前配色为我的主题</button></div><div className="appearance-preview theme-preview wallpaper-preview"><WallpaperLayers wallpaper={currentWallpaper} avatar={activeCharacter.avatar} themeColor={chatBaseColor} /><div className="wallpaper-preview-content"><small>当前聊天预览</small><p>主题与壁纸叠加后的实际效果。</p></div></div><div className="appearance-card"><label className="appearance-color-row"><div><strong>主题底色</strong><small>关闭独立壁纸后显示 · {chatBaseColor}</small></div><input type="color" value={chatBaseColor} onChange={(event) => setChatBaseColor(event.target.value)} /></label></div>{chatScoped && activeConversation?.phone && <div className="privacy-note" role="note">小手机聊天的背景单独设置：在小手机聊天里点右上角 ••• →「设置当前聊天背景」。这里的壁纸只管普通聊天。</div>}{wallpaperStorageError && <div className="privacy-note" role="alert">{wallpaperStorageError}{wallpaperHydrationReady && <button className="soft-button" onClick={() => setChatWallpapers((current) => ({ ...current }))}>重试保存壁纸</button>}</div>}<WallpaperSettings key={wallpaperKey} wallpaper={currentWallpaper} avatar={activeCharacter.avatar} themeColor={chatBaseColor} scopeLabel={activeConversation?.kind === 'group' ? activeConversation.title : activeCharacter.name} themeName={allThemes.find((item) => item.id === effectiveThemeId)?.name} group={activeConversation?.kind === 'group'} ready={persistenceReady && wallpaperHydrationReady} upload={wallpaperUploads[wallpaperKey]} onChange={updateChatWallpaper} onUpload={(file) => { void uploadChatWallpaper(file) }} onReset={resetChatWallpaper} /><PetSettings enabled={petEnabled} variant={petVariant} onEnabledChange={setPetEnabled} onVariantChange={setPetVariant} onReset={() => setPetPosition({ x: .86, y: .7 })} /></section></>}
    {page === 'font' && <><BackHeader title="字体与文字颜色" onBack={goBack} action={<button className="soft-button" onClick={() => { setUiFontScale(90); setUiFontWeight(500); setChatFontSize(16); setChatTextColor('#4e4852'); setChatNarrationColor('#7f7089'); setChatQuoteColor('#7b4d67') }}>恢复默认</button>} /><section className="settings-stack appearance-page compact-settings"><div className="appearance-card range-group"><RangeRow label="界面字号" hint="统一调整标题、按钮、说明与编辑区文字" value={uiFontScale} min={80} max={115} step={5} onChange={setUiFontScale} /><RangeRow label="界面字重" hint="数值越小越轻，聊天正文也跟着变" value={uiFontWeight} min={400} max={700} step={100} onChange={setUiFontWeight} /></div><div className={`appearance-preview chat-font-preview chat-font-preview-${chatTheme}`} style={{ '--chat-font-size': `${chatFontSize}px`, '--ui-font-weight': uiFontWeight, color: chatTextColor, fontSize: chatFontSize } as React.CSSProperties}><small>聊天正文预览</small><p><span style={{ color: chatNarrationColor }}>（他终于等到你回来。）</span><br /><span style={{ color: chatQuoteColor }}>“我一直在这里。”</span></p></div><div className="appearance-card"><RangeRow label="聊天正文字号" hint="只调整聊天内容，不影响系统界面 · 每档 0.5px" value={chatFontSize} min={CHAT_FONT_MIN} max={CHAT_FONT_MAX} step={CHAT_FONT_STEP} format={formatChatFontSize} onChange={setChatFontSize} /><label className="appearance-color-row"><div><strong>正文颜色</strong><small>{chatTextColor}</small></div><input type="color" value={chatTextColor} onChange={(event) => setChatTextColor(event.target.value)} /></label><label className="appearance-color-row"><div><strong>旁白颜色</strong><small>识别 *旁白*、（旁白）</small></div><input type="color" value={chatNarrationColor} onChange={(event) => setChatNarrationColor(event.target.value)} /></label><label className="appearance-color-row"><div><strong>引用颜色</strong><small>识别 “对话” 与「对话」</small></div><input type="color" value={chatQuoteColor} onChange={(event) => setChatQuoteColor(event.target.value)} /></label></div></section></>}

    {page === 'display-reply' && <><BackHeader title="显示与回复" onBack={goBack} action={<span className="saved-label">自动保存</span>} /><section className="settings-stack compact-settings display-reply-page"><div className="drawer-compact-group display-reply-card"><div className="drawer-section-title"><strong>消息显示</strong></div><div className="drawer-inline-setting"><span>布局方式</span><div className="mini-segment"><button className={chatLayout === 'bubble' ? 'active' : ''} onClick={() => setChatLayout('bubble')}>气泡</button><button className={chatLayout === 'flat' ? 'active' : ''} onClick={() => setChatLayout('flat')}>平铺</button></div></div><div className="drawer-color-setting"><label><span>正文</span><input type="color" value={chatTextColor} onChange={(event) => setChatTextColor(event.target.value)} /></label><label><span>旁白</span><input type="color" value={chatNarrationColor} onChange={(event) => setChatNarrationColor(event.target.value)} /></label><label><span>引用</span><input type="color" value={chatQuoteColor} onChange={(event) => setChatQuoteColor(event.target.value)} /></label></div></div><div className="drawer-compact-group display-reply-card"><div className="drawer-section-title"><strong>剧情美化</strong></div><div className="drawer-inline-setting film-card-setting"><span><b>剧情美化卡</b><small>所有角色通用：每条剧情回复底部多一张小卡（唱片机、胶片、人物档案、心声）。单人剧情和普通群聊生效，小手机不加。</small></span><button type="button" role="switch" aria-checked={filmCardEnabled} aria-label="剧情美化卡" className={`switch ${filmCardEnabled ? 'on' : ''}`} onClick={() => setFilmCardEnabled((on) => !on)}><span /></button></div><div className="drawer-inline-setting status-theme-setting"><span><b>状态栏样式</b><small>角色回复里的状态栏怎么画。「睡莲游鲤」：湖面水墨底 + 一条绕着字游的锦鲤，读角色卡状态栏里的时间、地点、天气、好感、状态、在场人物，缺哪项就不显示哪块。小手机不变。</small></span><div className="mini-segment">{STATUS_THEMES.map((theme) => <button key={theme.id} type="button" className={statusTheme === theme.id ? 'active' : ''} aria-pressed={statusTheme === theme.id} onClick={() => setStatusTheme(theme.id)}>{theme.name}</button>)}</div></div></div><div className="drawer-compact-group display-reply-card"><div className="drawer-section-title"><strong>群聊回复</strong></div>{activeConversation?.kind === 'group' ? <div className="drawer-inline-setting reply-mode-row"><span>回复模式</span><strong>指定 @</strong></div> : <div className="display-reply-note">当前是单角色对话，消息会由当前角色直接回复。</div>}<div className="display-reply-note">群聊只会由你 @ 点名的角色发言；新增或删除成员不会改变这个规则。</div></div></section></>}

    {/* v200：剧情美化卡开着时，聊天页（非小手机）不显示音乐小浮窗；播放器本身不卸载，歌不停 */}
    <ErrorBoundary name="播放器"><MusicPlayer hideFloat={filmCardEnabled && page === 'chat' && !activeConversation?.phone} /></ErrorBoundary>
    <FilmGalleryManager />
    {composerToolsOpen && <div className="composer-tools-layer" role="dialog" aria-modal="true" aria-label="更多功能">
      <button className="drawer-backdrop" aria-label="关闭更多功能" onClick={closeComposerTools} />
      <section className="composer-tools-sheet">
        <header><strong>更多</strong><button type="button" aria-label="关闭更多功能" onClick={closeComposerTools}>×</button></header>
        <div className="composer-tools-grid">
          <button className="reply-helper-action" aria-label="AI 帮答" onClick={() => void generateReplyHelperDraft()} disabled={replyHelperState === 'generating' || isGenerating}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M16 4c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12Z" /></svg></span>
            <strong>{replyHelperState === 'generating' ? '起草中…' : 'AI 帮答'}</strong>
          </button>
          {activeConversation?.phone && !activeConversation.phone.dm && <button className="reply-helper-action" aria-label="群互动小游戏" onClick={() => { setComposerToolsOpen(false); setPhoneGamesId(activeConversation.id) }} disabled={isGenerating}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="5" y="5" width="22" height="22" rx="5" /><circle cx="11" cy="11" r="1.5" /><circle cx="21" cy="11" r="1.5" /><circle cx="16" cy="16" r="1.5" /><circle cx="11" cy="21" r="1.5" /><circle cx="21" cy="21" r="1.5" /></svg></span>
            <strong>小游戏</strong>
          </button>}
          {activeConversation?.phone && !activeConversation.phone.dm && <button className="reply-helper-action" aria-label={activeBigTwo ? '回到锄大地牌桌' : '锄大地'} onClick={() => { setComposerToolsOpen(false); if (readBigTwo(activeConversation.phone?.bigTwo)) setBigTwoViewId(activeConversation.id); else if (readUndercover(activeConversation.phone?.undercover)) flashPhoneToast('谁是卧底还没散局，先散了再开'); else setBigTwoSetupId(activeConversation.id) }}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="5" y="8" width="13" height="18" rx="2.5" /><rect x="14" y="5" width="13" height="18" rx="2.5" /><path d="M20.5 10.5l2.2 3.2-2.2 3.2-2.2-3.2z" /></svg></span>
            <strong>{activeBigTwo ? '牌局中' : '锄大地'}</strong>
          </button>}
          {activeConversation?.phone && !activeConversation.phone.dm && <button className="reply-helper-action" aria-label={activeUndercover ? '回到谁是卧底' : '谁是卧底'} onClick={() => { setComposerToolsOpen(false); if (readUndercover(activeConversation.phone?.undercover)) setUndercoverViewId(activeConversation.id); else if (readBigTwo(activeConversation.phone?.bigTwo)) flashPhoneToast('锄大地还没散局，先散了再开'); else setUndercoverSetupId(activeConversation.id) }}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><circle cx="16" cy="12" r="5" /><path d="M7 27c1.5-5 5-7.5 9-7.5s7.5 2.5 9 7.5" /><path d="M9 11h14" /><path d="M11 11c0-3 2-6 5-6s5 3 5 6" /></svg></span>
            <strong>{activeUndercover ? (activeUndercover.phase === 'over' ? '卧底结算' : '卧底中') : '谁是卧底'}</strong>
          </button>}
          {activeConversation?.phone && !activeConversation.phone.dm && <button className="reply-helper-action" aria-label={activeConversation.phone.theater ? '小剧场进行中' : '开一场小剧场'} onClick={() => { setComposerToolsOpen(false); if (activeConversation.phone?.theater) { flashPhoneToast('已经在演了：点顶上的小剧场条可以落幕'); return } setTheaterSheet({ conversationId: activeConversation.id }) }}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M6 7h20v6c0 6-4.5 11-10 11S6 19 6 13z" /><path d="M11 13h.01M21 13h.01M12 18c2.2 2 5.8 2 8 0" /></svg></span>
            <strong>{activeConversation.phone.theater ? '演出中' : '小剧场'}</strong>
          </button>}
          {activeConversation?.phone && <button className="reply-helper-action" aria-label="发金币红包" onClick={() => { setComposerToolsOpen(false); setRedPacketSheetOpen(true) }} disabled={isGenerating}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M7 9h18v17H7z" /><path d="M7 14h18M12 9c-2-1-3-4-1-5 2-1 4 2 5 5m4 0c2-1 3-4 1-5-2-1-4 2-5 5M16 9v17" /></svg></span>
            <strong>红包</strong>
          </button>}
          {activeConversation?.phone && <button className="reply-helper-action" aria-label="转账给某人" onClick={() => { setComposerToolsOpen(false); setTransferSheetOpen(true) }} disabled={isGenerating}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M6 11h19l-5-5m6 15H7l5 5" /></svg></span>
            <strong>转账</strong>
          </button>}
          {activeConversation?.phone && <button className="reply-helper-action" aria-label="送礼物" onClick={() => { setComposerToolsOpen(false); setPhoneGiftSheetOpen(true) }} disabled={isGenerating}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="6" y="13" width="20" height="13" rx="1.5" /><path d="M5 9h22v4H5zM16 9v17M16 9c-2-4-7-5-7-2s5 2 7 2m0 0c2-4 7-5 7-2s-5 2-7 2" /></svg></span>
            <strong>礼物</strong>
          </button>}
          {activeConversation?.phone && <button className="reply-helper-action" aria-label="点外卖" onClick={() => { setComposerToolsOpen(false); setTakeoutSheetOpen(true) }} disabled={isGenerating}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><circle cx="9" cy="23" r="3" /><circle cx="24" cy="23" r="3" /><path d="M12 23h9l3-8h-6l-2 5h-6M18 10h5l1 5M6 12h8v6H6z" /></svg></span>
            <strong>外卖</strong>
          </button>}
          {activeConversation?.phone && !activeConversation.phone.dm && <button className="reply-helper-action" aria-label="发起投票" onClick={() => { setComposerToolsOpen(false); setPollSheetOpen(true) }} disabled={isGenerating}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="6" y="5" width="20" height="22" rx="3" /><path d="M11 12h10M11 17h7M11 22h4" /></svg></span>
            <strong>投票</strong>
          </button>}
          <button className="reply-helper-action image-send-action" aria-label="发送图片或视频" onClick={() => chatImageInputRef.current?.click()} disabled={imageBusy || pendingImages.length >= CHAT_IMAGE_LIMIT}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="5" y="6" width="22" height="20" rx="2" /><circle cx="12" cy="12" r="2" /><path d="m7 23 6-6 4 4 3-3 5 5" /></svg></span>
            <strong>{imageBusy ? '处理中…' : '图片/视频'}</strong>
          </button>
          <button className="reply-helper-action" aria-label="一起听歌" onClick={() => { setComposerToolsOpen(false); useMusicStore.getState().setSheetOpen(true) }}>
            <span aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M12 23V8l13-3v15" /><circle cx="9" cy="23" r="3" /><circle cx="22" cy="20" r="3" /></svg></span>
            <strong>听歌</strong>
          </button>
        </div>
        <p>{replyHelperState === 'generating' ? 'AI 正在读取当前聊天并起草回复' : pendingImages.length ? `已选 ${pendingImages.length}/${CHAT_IMAGE_LIMIT} 张图片` : 'AI 帮答只填入输入框，由你确认后再发送'}</p>
        <input ref={chatImageInputRef} type="file" accept="image/*,video/*" multiple hidden onChange={(event) => { const files = event.currentTarget.files; void addChatImages(files).finally(() => { if (chatImageInputRef.current) chatImageInputRef.current.value = '' }); setComposerToolsOpen(false) }} />
      </section>
    </div>}
    {bigTwoSetupId && activeConversation?.id === bigTwoSetupId && activeConversation.phone && !activeConversation.phone.dm && <PhoneBigTwoSetup members={(activeConversation.participantIds || []).filter((id) => !isPhoneHeld(activeConversation.phone!.holding, id)).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item)).map((item) => ({ id: item.id, name: item.name, avatar: item.avatar }))} onStart={(ids) => startBigTwo(activeConversation.id, ids)} onClose={() => setBigTwoSetupId(null)} />}
    {activeBigTwo && activeConversation && bigTwoViewId === activeConversation.id && <PhoneBigTwoTable chat={gameChatLines(activeConversation)} state={{ ...activeBigTwo, seats: activeBigTwo.seats.map((seat, index) => index === 0 ? seat : { ...seat, avatar: characters.find((item) => item.id === seat.id)?.avatar }) }} userName={identityFor(activeConversation).name} userAvatar={identityFor(activeConversation).avatar} onPlay={(cards) => playBigTwoCards(activeConversation.id, cards)} onPass={() => passBigTwo(activeConversation.id)} onMinimize={() => setBigTwoViewId(null)} onQuit={() => quitBigTwo(activeConversation.id)} onAgain={() => againBigTwo(activeConversation.id)} onPenalty={(text) => setBigTwoPenalty(activeConversation.id, text)} onChoose={(choice) => chooseBigTwo(activeConversation.id, choice)} onClose={() => { setBigTwoViewId(null); dropBigTwo(activeConversation.id) }} />}
    {undercoverSetupId && activeConversation?.id === undercoverSetupId && activeConversation.phone && !activeConversation.phone.dm && <PhoneUndercoverSetup members={(activeConversation.participantIds || []).filter((id) => !isPhoneHeld(activeConversation.phone!.holding, id)).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item)).map((item) => ({ id: item.id, name: item.name, avatar: item.avatar }))} onStart={(ids, withMe) => startUndercover(activeConversation.id, ids, withMe)} onClose={() => setUndercoverSetupId(null)} />}
    {activeUndercover && activeConversation && undercoverViewId === activeConversation.id && <PhoneUndercoverTable chat={gameChatLines(activeConversation)} state={{ ...activeUndercover, seats: activeUndercover.seats.map((seat) => seat.id === 'user' ? seat : { ...seat, avatar: characters.find((item) => item.id === seat.id)?.avatar }) }} userName={identityFor(activeConversation).name} userAvatar={identityFor(activeConversation).avatar} onVote={(seat) => voteUndercover(activeConversation.id, seat)} onDescribe={() => { setUndercoverViewId(null); window.setTimeout(() => composerRef.current?.focus(), 80) }} onMinimize={() => setUndercoverViewId(null)} onQuit={() => quitUndercover(activeConversation.id)} onAgain={() => againUndercover(activeConversation.id)} onClose={() => { setUndercoverViewId(null); dropUndercover(activeConversation.id) }} />}
    {phoneGamesId && activeConversation?.id === phoneGamesId && activeConversation.phone && !activeConversation.phone.dm && <PhoneGames key={phoneGamesId} current={activeConversation.phone.game} busy={isGenerating} onEnd={endPhoneGame} members={[{ id: 'user', name: identityFor(activeConversation).name }, ...(activeConversation.participantIds || []).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item)).map((item) => ({ id: item.id, name: item.name }))]} onClose={() => setPhoneGamesId(null)} onPlay={(kind, players, mode, task) => void playPhoneGame(activeConversation, kind, players, mode, task)} />}
    {page === 'chat' && stageView && activeConversation?.id === stageView.conversationId && activeConversation.phone && !activeConversation.phone.dm && (() => {
      const phone = activeConversation.phone
      const live = readPhoneTheater(phone.theater)
      const stage = live?.id === stageView.theaterId ? live : readPhoneTheaterLog(phone.theaters).find((item) => item.id === stageView.theaterId)
      if (!stage) return null
      const ended = live?.id !== stage.id
      const conversationId = activeConversation.id
      const castNames = stage.castIds.map((id) => characters.find((item) => item.id === id)?.name || '某人')
      // v461 台上 / 台下的人（@ 选人那排、加人面板）
      const stageMembers = (ids: string[]) => ids.map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item)).map((item) => ({ id: item.id, name: item.name, avatar: item.avatar }))
      return <PhoneTheaterStage key={stage.id} theater={stage} ended={ended} passages={(() => { const items = theaterStageItems(activeConversation, stage, isGenerating); return buildStagePassages(items, { opening: stageOpeningScene(stage, items) }) })()} castNames={castNames} userName={identityFor(activeConversation).name} multiCast={stage.castIds.length > 1}
        danmakuOn={danmakuEnabled(phone)} danmaku={danmaku.conversationId === conversationId ? danmaku.items : []} onDanmakuDone={(id) => setDanmaku((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }))}
        onToggleDanmaku={() => togglePhoneDanmaku(conversationId)} onEnd={() => endPhoneTheaterNow(conversationId)}
        audienceCount={ended ? undefined : danmakuAudienceOf(activeConversation).length} danmakuNote={danmakuNote?.conversationId === conversationId ? danmakuNote.text : ''} danmakuDetail={danmakuNote?.conversationId === conversationId ? danmakuNote.detail || '' : ''} onDismissDanmakuDetail={() => setDanmakuNote(null)}
        busy={isGenerating || phoneTurnRunningRef.current.has(conversationId)} error={stageRegenPending ? chatError : ''} onRegenerate={(id) => regenerateStageMessage(conversationId, id)} onSetScene={ended ? undefined : (scene) => setStageScene(conversationId, stage.id, scene)} onDismissError={() => { setStageRegenPending(false); setChatError('') }}
        onClose={() => { setStageRegenPending(false); stageMinimizedRef.current.add(stage.id); setStageView(null) }} onSend={(text) => { setStageRegenPending(false); sendStageLine(conversationId, text) }}
        avatars={Object.fromEntries([...new Set([...stage.castIds, ...(activeConversation.participantIds || [])])].map((id) => [id, characters.find((item) => item.id === id)?.avatar]))} userAvatar={identityFor(activeConversation).avatar}
        onHelp={ended ? undefined : (current) => generateStageHelperDraft(conversationId, stage.id, current)}
        cast={stageMembers(stage.castIds)} audience={ended ? [] : stageMembers(theaterAddCandidates((activeConversation.participantIds || []).filter((id) => !isPhoneHeld(phone.holding, id) && !isPhoneMuted(phone.mutes, id, Date.now())).map((id) => ({ id })), stage).map((item) => item.id))}
        onAddCast={ended ? undefined : (id) => addStageCast(conversationId, id)} onRemoveCast={ended ? undefined : (id) => removeStageCast(conversationId, id)} />
    })()}
    {theaterSheet && activeConversation?.id === theaterSheet.conversationId && activeConversation.phone && !activeConversation.phone.dm && <PhoneTheaterSheet key={theaterSheet.conversationId + (theaterSheet.wishId || '')} members={(activeConversation.participantIds || []).filter((id) => !isPhoneHeld(activeConversation.phone!.holding, id)).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item)).map((item) => ({ id: item.id, name: item.name, avatar: item.avatar }))} initial={{ castIds: theaterSheet.castIds, background: theaterSheet.background }} fromWish={Boolean(theaterSheet.wishId)} onStart={(draft) => startPhoneTheater(theaterSheet.conversationId, draft, theaterSheet.wishId)} onClose={() => setTheaterSheet(null)} />}
    {redPacketSheetOpen && activeConversation?.phone && <RedPacketSendSheet dm={Boolean(activeConversation.phone.dm)} memberCount={(activeConversation.participantIds || []).length} onSend={sendRedPacket} onClose={() => setRedPacketSheetOpen(false)} />}
    {phoneGiftSheetOpen && activeConversation?.phone && <div className="phone-gift-sheet" role="dialog" aria-modal="true" aria-label="送礼物"><PhoneGifts
      members={(activeConversation.participantIds?.length ? activeConversation.participantIds : [activeConversation.characterId]).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item))}
      groups={activeConversation.phone.dm ? [] : [{ id: activeConversation.id, title: phoneGroupDisplayTitle(activeConversation.title, activeConversation.participantIds?.length || 0), memberIds: activeConversation.participantIds || [], updatedAt: activeConversation.updatedAt }]}
      fixedDestination={activeConversation.phone.dm ? { id: activeConversation.id, label: '私聊', dm: true } : { id: activeConversation.id, label: phoneGroupDisplayTitle(activeConversation.title, activeConversation.participantIds?.length || 0), dm: false }}
      onClose={() => setPhoneGiftSheetOpen(false)}
      onSend={async (item, character, note, destinationId) => { setPhoneGiftSheetOpen(false); await sendPhoneGift(item, character, note, destinationId, destinationId === activeConversation?.id) }} /></div>}
    {transferSheetOpen && activeConversation?.phone && <TransferSheet members={(activeConversation.participantIds?.length ? activeConversation.participantIds : [activeConversation.characterId]).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item)).map((item) => ({ id: item.id, name: item.name }))} onSend={sendTransfer} onClose={() => setTransferSheetOpen(false)} />}
    {pollSheetOpen && activeConversation?.phone && !activeConversation.phone.dm && <PollSheet onSend={sendPoll} onClose={() => setPollSheetOpen(false)} />}
    {takeoutSheetOpen && activeConversation?.phone && <TakeoutSheet members={(activeConversation.participantIds?.length ? activeConversation.participantIds : [activeConversation.characterId]).filter((id) => !isPhoneHeld(activeConversation.phone!.holding, id)).map((id) => characters.find((item) => item.id === id)).filter((item): item is Character => Boolean(item)).map((item) => ({ id: item.id, name: item.name }))} balance={readPoints().balances.user || 0} onSend={sendTakeout} onClose={() => setTakeoutSheetOpen(false)} />}
    {redPacketView && activeConversation && (() => { const list = readRedPackets(); const found = findRedPacket(list, activeConversation.id, redPacketView.info, redPacketView.near); return <RedPacketDetail info={redPacketView.info} packet={found} ordinal={found ? redPacketOrdinal(list, found) : undefined} onClose={() => setRedPacketView(null)} /> })()}
    {viewerImage && <div className="chat-image-viewer" role="dialog" aria-modal="true" aria-label="查看图片" onClick={() => setViewerImage(null)}><img src={viewerImage.dataUrl} alt="" /><button type="button" aria-label="关闭图片">×</button></div>}

    {mentionPickerOpen && activeConversation?.kind === 'group' && <MentionPicker members={groupParticipants} everyone={Boolean(activeConversation.phone && !activeConversation.phone.dm)} onPick={insertGroupMention} onClose={closeMentionPicker} />}

    {chatGroupSheet && <div className="character-menu-layer library-sheet-layer"><button className="drawer-backdrop" aria-label="关闭分组" onClick={() => setChatGroupSheet(null)} /><section className="conversation-menu library-group-sheet"><header><div><small>聊天分组</small><strong>{conversations.find((item) => item.id === chatGroupSheet.id)?.title}</strong></div><button onClick={() => setChatGroupSheet(null)}>×</button></header>
      <div className="library-sheet-block"><small>放进哪个组</small><input value={chatGroupSheet.group} maxLength={40} onChange={(event) => setChatGroupSheet({ ...chatGroupSheet, group: event.target.value })} placeholder="例如：谢聿衡篇（留空 = 不分组）" /><div className="library-chip-row">{chatGroupNames(conversations).map((name) => <button key={name} className={chatGroupSheet.group.trim() === name ? 'active' : ''} onClick={() => setChatGroupSheet({ ...chatGroupSheet, group: name })}>{name}</button>)}<button className={!chatGroupSheet.group.trim() ? 'active' : ''} onClick={() => setChatGroupSheet({ ...chatGroupSheet, group: '' })}>不分组</button></div></div>
      <button className="library-sheet-save" onClick={saveChatGroupSheet}>保存</button></section></div>}
    {chatGroupEditor && <div className="character-menu-layer library-sheet-layer"><button className="drawer-backdrop" aria-label="关闭成员管理" onClick={() => setChatGroupEditor(null)} /><section className="conversation-menu library-group-sheet"><header><div><small>管理分组里的聊天</small><strong>已选 {chatGroupEditor.memberIds.length} 个</strong></div><button onClick={() => setChatGroupEditor(null)}>×</button></header>
      <div className="library-sheet-block"><small>组名</small><input value={chatGroupEditor.name} maxLength={40} onChange={(event) => setChatGroupEditor({ ...chatGroupEditor, name: event.target.value })} /></div>
      <div className="library-member-list">{sortedConversations.slice().sort((a, b) => Number(chatGroupEditor.memberIds.includes(b.id)) - Number(chatGroupEditor.memberIds.includes(a.id))).map((item) => {
        const checked = chatGroupEditor.memberIds.includes(item.id)
        const elsewhere = item.chatGroup && item.chatGroup !== chatGroupEditor.original ? item.chatGroup : ''
        const who = characters.find((character) => character.id === item.characterId)?.name || ''
        return <button key={item.id} className={`library-member${checked ? ' checked' : ''}`} aria-pressed={checked} onClick={() => setChatGroupEditor({ ...chatGroupEditor, memberIds: checked ? chatGroupEditor.memberIds.filter((id) => id !== item.id) : [...chatGroupEditor.memberIds, item.id] })}><i>{checked ? '✓' : ''}</i><strong>{item.title}</strong><span>{who}{elsewhere ? ` · 现在在「${elsewhere}」` : ''}</span></button>
      })}</div>
      <button className="library-sheet-save" onClick={saveChatGroupEditor}>保存</button></section></div>}
    {groupEditor && <div className="character-menu-layer library-sheet-layer"><button className="drawer-backdrop" aria-label="关闭成员管理" onClick={() => setGroupEditor(null)} /><section className="conversation-menu library-group-sheet"><header><div><small>管理分组成员</small><strong>已选 {groupEditor.memberIds.length} 张</strong></div><button onClick={() => setGroupEditor(null)}>×</button></header>
      <div className="library-sheet-block"><small>组名</small><input value={groupEditor.name} maxLength={40} onChange={(event) => setGroupEditor({ ...groupEditor, name: event.target.value })} /></div>
      <div className="library-member-list">{characters.filter((item) => item.creator !== '惟境内置导演模板').slice().sort((a, b) => Number(groupEditor.memberIds.includes(b.id)) - Number(groupEditor.memberIds.includes(a.id))).map((item) => {
        const checked = groupEditor.memberIds.includes(item.id)
        const elsewhere = item.libraryGroup && item.libraryGroup !== groupEditor.original ? item.libraryGroup : ''
        return <button key={item.id} className={`library-member${checked ? ' checked' : ''}`} aria-pressed={checked} onClick={() => setGroupEditor({ ...groupEditor, memberIds: checked ? groupEditor.memberIds.filter((id) => id !== item.id) : [...groupEditor.memberIds, item.id] })}><i>{checked ? '✓' : ''}</i><span className="library-member-copy"><strong>{item.name}</strong>{(effectiveLibraryRole(item) || elsewhere) && <small>{[effectiveLibraryRole(item) ? LIBRARY_ROLE_LABELS[effectiveLibraryRole(item) as LibraryRole] : '', elsewhere ? `现在在「${elsewhere}」` : ''].filter(Boolean).join(' · ')}</small>}</span></button>
      })}</div>
      <button className="library-sheet-save" onClick={saveGroupEditor}>保存</button></section></div>}
    {librarySheet && <div className="character-menu-layer library-sheet-layer"><button className="drawer-backdrop" aria-label="关闭分组" onClick={() => setLibrarySheet(null)} /><section className="conversation-menu library-group-sheet"><header><div><small>分组与身份</small><strong>{librarySheet.ids.length > 1 ? `${librarySheet.ids.length} 个角色` : characters.find((item) => item.id === librarySheet.ids[0])?.name}</strong></div><button onClick={() => setLibrarySheet(null)}>×</button></header>
      <div className="library-sheet-block"><small>属于哪个故事</small><input value={librarySheet.group ?? ''} maxLength={40} onChange={(event) => setLibrarySheet({ ...librarySheet, group: event.target.value })} placeholder={librarySheet.group === undefined ? '分组不同，未修改时各自保留' : '例如：谢聿衡篇（留空 = 不分组）'} /><div className="library-chip-row">{libraryGroupNames(characters).map((name) => <button key={name} className={librarySheet.group?.trim() === name ? 'active' : ''} onClick={() => setLibrarySheet({ ...librarySheet, group: name })}>{name}</button>)}<button className={librarySheet.group === '' ? 'active' : ''} onClick={() => setLibrarySheet({ ...librarySheet, group: '' })}>不分组</button></div></div>
      <div className="library-sheet-block"><small>在故事里的身份</small><div className="library-chip-row">{LIBRARY_ROLES.map((role) => <button key={role} className={librarySheet.role === role ? 'active' : ''} onClick={() => setLibrarySheet({ ...librarySheet, role })}>{LIBRARY_ROLE_LABELS[role]}</button>)}<button className={librarySheet.role === null ? 'active' : ''} onClick={() => setLibrarySheet({ ...librarySheet, role: null })}>不标</button></div>{librarySheet.role === undefined && <p>这几张身份不一样，不点就各自保留。</p>}</div>
      <button className="library-sheet-save" onClick={saveLibrarySheet}>保存</button></section></div>}
    {menuCharacter && <div className="character-menu-layer"><button className="drawer-backdrop" aria-label="关闭角色菜单" onClick={() => setCharacterMenuId(null)} /><section className="conversation-menu character-action-menu"><header><div><small>角色操作</small><strong>{menuCharacter.name}</strong></div><button onClick={() => setCharacterMenuId(null)}>×</button></header><button onClick={() => { selectLibraryCharacter(menuCharacter.id); setCharacterMenuId(null); navigate('card-data') }}>编辑角色卡</button><button onClick={() => { openLibrarySheet([menuCharacter.id]); setCharacterMenuId(null) }}>分组与身份{menuCharacter.libraryGroup ? ` · ${menuCharacter.libraryGroup}` : ''}</button><button onClick={() => duplicateCharacter(menuCharacter)}>复制角色</button><button onClick={() => exportCharacter(menuCharacter)}>导出 Character Card V3 JSON</button><button className="danger" onClick={() => deleteCharacter(menuCharacter)}>删除角色及相关数据</button></section></div>}

    {drawer && <div className="drawer-layer" role="presentation">
      <button className="drawer-backdrop" aria-label="关闭抽屉" onClick={() => { setDrawer(null); setConversationMenuId(null) }} />
      {drawer === 'left' && <aside className="app-drawer left-drawer" aria-label="对话列表">
        <header className="drawer-header"><div><small>惟境</small><h2>{inPhoneChat ? '小手机聊天' : '全部聊天'}</h2></div>{inPhoneChat ? <button onClick={returnToPhoneList}>回小手机</button> : <button onClick={goHome}>回首页</button>}</header>
        <div className="conversation-list">{sortedConversations.length ? (() => {
          const renderRow = (conversation: Conversation) => {
          const character = characters.find((item) => item.id === conversation.characterId) || demoCharacter
          const preview = conversation.messages[conversation.messages.length - 1]?.text || character.greeting
          return <div className={`conversation-row ${conversation.id === activeConversation?.id ? 'active' : ''}`} key={conversation.id}>
            <button className="conversation-main" onClick={() => openConversation(conversation)}>{character.avatar ? <img src={character.avatar} alt="" /> : <span>{character.name.slice(-1)}</span>}<div><strong>{conversation.title}</strong><small>{character.name} · {preview.slice(0, 32)}</small></div></button>
            <button className="conversation-more" aria-label={`管理${conversation.title}`} onClick={() => setConversationMenuId(conversation.id)}>•••</button>
          </div>
          }
          const sections = groupConversations(sortedConversations)
          if (sections.length === 1 && sections[0].key === '__ungrouped__') return sections[0].items.map(renderRow)
          return sections.map((section) => {
            const collapsed = collapsedChatGroups.includes(section.key)
            return <div className="chat-group" key={section.key}>
              <div className="library-group-head"><button className={`library-group-header${collapsed ? ' collapsed' : ''}`} aria-expanded={!collapsed} onClick={() => toggleChatGroup(section.key)}><strong>{section.name}</strong><span>{section.items.length} 个</span><i>›</i></button>{section.key !== '__ungrouped__' && <button className="library-group-edit" onClick={() => openChatGroupEditor(section.name)}>成员</button>}</div>
              {!collapsed && section.items.map(renderRow)}
            </div>
          })
        })() : <div className="drawer-empty">还没有对话，从角色库选择一个角色开始吧。</div>}</div>
        <nav className="drawer-bottom-nav"><button onClick={() => navigate('api', 'left')}><span>⌁</span><small>API 连接</small></button><button onClick={() => navigate('characters', 'left')}><span>◉</span><small>角色</small></button><button onClick={() => navigate('more', 'left')}><span>•••</span><small>更多</small></button></nav>
      </aside>}

      {drawer === 'right' && <aside ref={rightDrawerRef} className="app-drawer right-drawer drawer-glass" aria-label="聊天设置">
        <header className="drawer-character compact"><div><small>{activeConversation?.kind === 'group' ? '群聊设置' : '聊天设置'}</small><h2>{(activeConversation ? shownTitle(activeConversation) : '') || activeCharacter.name}</h2></div><button onClick={() => { closeMemberManagement(); setDrawer(null) }}>×</button></header>
        <div className="right-drawer-scroll">
          {activeConversation?.fork && <section className="drawer-compact-group"><div className="drawer-section-title"><strong>独立剧情分线</strong></div><p className="branch-context-note">只沿这条分线的正文与记忆继续，不同步原线后来的事实。项目场记沿用分叉时快照；另行绑定剧本项目后使用新项目。</p><button disabled={isGenerating || !conversations.some((item) => item.id === activeConversation.fork?.parentId)} onClick={returnToParentConversation}><span>{conversations.some((item) => item.id === activeConversation.fork?.parentId) ? '返回原剧情（原线已保留）' : '原剧情已删除，分线仍独立保留'}</span><i>↩</i></button></section>}
          <section className="conversation-stats-card" aria-label="本次共演统计"><div className="conversation-stats-heading"><strong>本次共演</strong><small>你每发送一次计一轮</small></div><div className="conversation-stats-grid"><div><strong>{conversationStats.rounds}</strong><span>对话轮数</span></div><div><strong>{conversationStats.replies}</strong><span>角色回复</span></div><div><strong>{conversationStats.total}</strong><span>消息总数</span></div></div></section>
          <section className={`drawer-members-section${memberManagementMode ? ' managing' : ''}`}><div className="drawer-section-title"><strong>{memberManagementMode ? `选择成员（已选 ${managedMemberIds.length}）` : `成员（${conversationMemberIds().length}）`}</strong><div className="drawer-member-actions">{!memberManagementMode && <button onClick={() => { closeMemberManagement(); setDrawer(null); setMemberPickerOpen(true) }}>＋ 添加 / 配置 API</button>}<button className={memberManagementMode ? 'active' : ''} onClick={() => memberManagementMode ? closeMemberManagement() : setMemberManagementMode(true)}>{memberManagementMode ? '退出' : '管理'}</button></div></div><div className="drawer-member-row">{conversationMemberIds().map((id) => { const member = characters.find((item) => item.id === id); if (!member) return null; const selected = managedMemberIds.includes(id); return <button type="button" className={`drawer-member-chip${selected ? ' selected' : ''}`} key={id} onClick={() => { if (memberManagementMode) toggleManagedMember(id) }} aria-pressed={memberManagementMode ? selected : undefined}>{member.avatar ? <img src={member.avatar} alt="" /> : <span>{member.name.slice(-1)}</span>}<small>{member.name}</small>{memberManagementMode && <i className="drawer-member-check" aria-hidden="true">{selected ? '✓' : ''}</i>}</button> })}</div>{memberManagementMode && <div className="drawer-member-management"><span>已选 {managedMemberIds.length}</span><button className="danger" disabled={!managedMemberIds.length} onClick={removeManagedMembers}>删除所选</button><button onClick={closeMemberManagement}>退出</button></div>}</section>
          {activeConversation && !activeConversation.phone && <section className="drawer-compact-group"><div className="drawer-section-title"><strong>戏里也记得戏外</strong></div><label className="toggle-row"><span>{activeConversation.offstageMemory === false ? '已关：戏里的他不知道独立窗口和小手机' : '开着：他带着独立窗口和小手机里的记忆入戏，当默契底色，不串进剧情'}</span><button type="button" className={`switch ${activeConversation.offstageMemory === false ? '' : 'on'}`} role="switch" aria-label="戏里也记得戏外" aria-checked={activeConversation.offstageMemory !== false} onClick={() => { const id = activeConversation.id; setConversations((current) => current.map((item) => item.id === id ? { ...item, offstageMemory: item.offstageMemory === false ? undefined : false } : item)) }}><span /></button></label></section>}
          {activeConversation?.phone && isPersonaStoreHydrated() && (() => {
            const personas = getPersonaState().personas.filter((p) => p.enabled)
            if (!personas.length) return null
            const bound = activeConversation.boundPersonaIds || []
            const toggle = (pid: string) => {
              const next = bound.includes(pid) ? bound.filter((x) => x !== pid) : [...bound, pid]
              const id = activeConversation.id
              setConversations((current) => current.map((item) => item.id === id ? { ...item, boundPersonaIds: next.length ? next : undefined } : item))
            }
            return <section className="drawer-compact-group backstage-groups"><div className="drawer-section-title"><strong>绑定人格窗口</strong></div><p className="branch-context-note">{bound.length ? `已绑定 ${bound.length} 个人格，说话时自动带入其窗口记忆。` : '点选要绑定的人格窗口，说话时自动带入其窗口记忆。不选则按角色自动匹配。'}</p>{personas.map((persona) => { const char = characters.find((c) => c.id === persona.characterId); return <button key={persona.id} aria-pressed={bound.includes(persona.id)} onClick={() => toggle(persona.id)}><span>{char?.name || '未知人格'}</span><i>{bound.includes(persona.id) ? '✓' : '＋'}</i></button> })}</section>
          })()}
          {activeConversation && (canHostCameos(activeConversation) || canHostGroupCameos(activeConversation)) && (() => {
            // v433：群剧情也有（在「成员」卡片下方、幕后手记上方）。
            const names = (canHostGroupCameos(activeConversation) ? presentGroupCameos(activeConversation, characters) : presentCameos(activeConversation, characters)).map((item) => item.character.name)
            return <section className="drawer-compact-group backstage-groups"><div className="drawer-section-title"><strong>拉客串</strong></div><button onClick={() => navigate('story-cameo', 'right')}><span>{names.length ? `客串中 · ${names.join('、')}` : '从别的世界观拉人来客串'}</span><i>{names.length ? '›' : '＋'}</i></button></section>
          })()}
          {activeConversation && !activeConversation.phone && activeConversation.kind === 'group' && <section className="drawer-compact-group backstage-groups"><div className="drawer-section-title"><strong>表格记忆</strong></div><button onClick={() => navigate('memory-tables', 'right')}><span>{memoryTablesActive(activeConversation) ? `🧾 表格记忆 · ${memoryTableRowCount(activeConversation.memoryTables ? normalizeMemoryTables(activeConversation.memoryTables) : undefined)} 行（整群一份）` : '🧾 表格记忆 · 已关'}</span><i>›</i></button></section>}
          {activeConversation && !activeConversation.phone && (() => {
            const book = activeConversation.backstageNotebook
            const writers = book?.writerIds || []
            const members = backstageMemberIds().filter((id) => id !== activeConversation.directorCharacterId).map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]
            if (!members.length) return null
            const conversationId = activeConversation.id
            const toggle = (id: string) => setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, backstageNotebook: toggleBackstageWriter(item.backstageNotebook, id) } : item))
            const count = book?.notes.length || 0
            const unread = unreadBackstageCount(book)
            return <section className="drawer-compact-group backstage-groups backstage-notebook-group"><div className="drawer-section-title"><strong>幕后手记</strong><button type="button" aria-expanded={backstageMembersOpen} onClick={toggleBackstageMembers}>{backstageMembersOpen ? '收起 ⌃' : `${writers.filter((id) => members.some((m) => m.id === id)).length ? `已选 ${writers.filter((id) => members.some((m) => m.id === id)).length} 人 · ` : ''}展开 ⌄`}</button></div>{backstageMembersOpen && members.map((member) => <button key={member.id} aria-pressed={writers.includes(member.id)} onClick={() => toggle(member.id)}><span>{member.name}</span><i>{writers.includes(member.id) ? '✓' : '＋'}</i></button>)}<button className="backstage-open" onClick={() => openBackstageNotes(conversationId)}><span>📓 打开幕后手记{count ? `（${count} 篇）` : ''}{unread ? <em>{unread} 新</em> : null}</span><i>›</i></button></section>
          })()}
          {activeConversation && !activeConversation.phone && (() => {
            const memberIds = backstageMemberIds()
            const groups = conversations.filter((item) => item.phone && !item.phone.dm && item.participantIds?.some((id) => memberIds.includes(id)))
            if (!groups.length) return null
            const pinned = (activeConversation.backstageGroupIds || []).filter((id) => groups.some((group) => group.id === id))
            const toggle = (id: string) => {
              const next = pinned.includes(id) ? pinned.filter((item) => item !== id) : [...pinned, id].slice(-2)
              setConversations((current) => current.map((item) => item.id === activeConversation.id ? { ...item, backstageGroupIds: next.length ? next : undefined } : item))
            }
            return <section className="drawer-compact-group backstage-groups"><div className="drawer-section-title"><strong>戏外小手机记忆</strong></div>{groups.map((group) => <button key={group.id} aria-pressed={pinned.includes(group.id)} onClick={() => toggle(group.id)}><span>{shownTitle(group)}</span><i>{pinned.includes(group.id) ? '✓' : '＋'}</i></button>)}</section>
          })()}
          {activeConversation?.phone && <section className="drawer-compact-group"><div className="drawer-section-title"><strong>小手机</strong></div><button onClick={() => { setDrawer(null); openPhonePage(activeConversation) }}><span>成员与绑定的过往对话</span><i>›</i></button></section>}
          <section className="drawer-compact-group"><div className="drawer-section-title"><strong>聊天设置</strong></div>{activeConversation?.directorCharacterId ? <button onClick={() => { setDirectorEditorTarget('conversation'); navigate('director-template', 'right') }}><span>共演导演资料 · 已启用</span><i>›</i></button> : <button onClick={openConversationDirectorCreator}><span>添加共演导演 · 保留当前剧情</span><i>＋</i></button>}{activeConversation?.directorCharacterId && activeConversation.directorConfig && <button disabled={!persistenceReady} onClick={() => saveDirectorToLibrary()}><span>保存导演卡到角色库</span><i>＋</i></button>}{[['剧情搜索与书签', 'chat-search'], ['模型发送内容', 'request-preview'], [`临时剧情 · ${activeConversation?.temporaryPlot?.text.trim() ? '待使用' : '未填写'}`, 'temporary-plot'], ['剧情脚本与变量', 'story-scripts'], ['情景与角色资料', 'card-data'], [`本剧场世界观背景 · ${activeConversation?.theaterWorldBackground?.trim() ? '已填写' : '未填写'}`, 'theater-world'], ['用户身份', 'identity'], ['主题与背景', 'appearance'], ['字体与文字颜色', 'font'], ['显示与回复', 'display-reply']].map(([label, target]) => <button key={label} onClick={() => target === 'request-preview' ? openRequestPreview() : navigate(target as Page, 'right')}><span>{label}</span><i>›</i></button>)}</section>
          <section className="drawer-compact-group"><div className="drawer-section-title"><strong>角色与高级设置</strong></div>{[['世界书', 'card-worldbook'], ['正则与美化', 'card-regex'], ['长期记忆', 'memory'], [`AI 帮答 · ${(apiChannels.find((item) => item.id === replyHelperApiId) || api).name || '未配置'}`, 'reply-helper-api'], [`API · ${api.name || '当前渠道'}`, 'api'], ['模型设置', 'model'], ['模型预设', 'preset'], ['应用设置', 'settings']].map(([label, target]) => <button key={label} onClick={() => navigate(target as Page, 'right')}><span>{label}</span><i>›</i></button>)}</section>
          <section className="drawer-compact-group drawer-actions-group"><button onClick={() => navigate('character-detail', 'right')}><span>查看角色详情</span><i>›</i></button><button onClick={compressOldContext} disabled={compressingContext || messages.length < 16}><span>{compressingContext ? '正在压缩旧上下文…' : activeConversation?.contextSummary && (activeConversation.contextSummaryRevision || 0) === (activeConversation.historyRevision || 0) ? `更新上下文摘要 · 已压缩 ${activeConversation.compressedUntil || 0} 条` : '压缩旧上下文'}</span><i>⌁</i></button><button onClick={() => setExportRange({ start: '1', end: String(messages.length) })}><span>导出当前对话 TXT</span><i>↓</i></button><button onClick={() => conversationTxtInputRef.current?.click()}><span>导入对话 TXT · 新建副本</span><i>↑</i></button></section>
        </div>
      </aside>}

      {menuConversation && <section className="conversation-menu" aria-label="会话操作">
        <header><div><small>会话操作</small><strong>{menuConversation.title}</strong></div><button onClick={() => setConversationMenuId(null)}>×</button></header>
        <button onClick={() => renameConversation(menuConversation)}>重命名</button>
        <button onClick={() => { setChatGroupSheet({ id: menuConversation.id, group: menuConversation.chatGroup || '' }); setConversationMenuId(null) }}>分组{menuConversation.chatGroup ? ` · ${menuConversation.chatGroup}` : ''}</button>
        <button onClick={() => startNewConversation(menuConversation)}>新对话（保留旧聊天）</button>
        <button className="restart-action" onClick={() => restartConversation(menuConversation)}>重启剧情（回到开场白）</button>
        <button onClick={() => cloneConversation(menuConversation)}>克隆对话</button>
        <button className="danger" onClick={() => deleteConversation(menuConversation)}>删除对话</button>
      </section>}
    </div>}

    {memberPickerOpen && activeConversation && <div className="member-picker-layer"><button className="drawer-backdrop" aria-label="关闭成员管理" onClick={() => setMemberPickerOpen(false)} /><section className="member-picker"><header><div><small>当前会话</small><strong>成员与独立 API</strong></div><button onClick={() => setMemberPickerOpen(false)}>×</button></header>{(() => {
      const availableCharacters = characters.filter((character) => character.creator !== '惟境内置导演模板' || conversationMemberIds().includes(character.id))
      const sections = groupLibraryCharacters(availableCharacters)
      return <div className="member-picker-list">{sections.map((section) => <div className="member-picker-group" key={section.key}><div className="member-picker-group-heading"><strong>{section.name}</strong><span>{section.items.length} 张</span></div>{section.items.map((character) => {
        const joined = conversationMemberIds().includes(character.id)
        const canRemove = conversationMemberIds().length > 1
        const channelId = activeConversation.participantApiIds?.[character.id] || api.id
        const channel = apiChannels.find((item) => item.id === channelId) || api
        const role = effectiveLibraryRole(character)
        return <article className={joined ? 'joined' : ''} key={character.id} onClick={() => { if (!joined) addConversationMember(character.id) }}><div className="member-picker-main"><CharacterPortrait item={character} /><div><strong>{character.name}</strong><small>{joined ? '已在当前会话' : [role ? LIBRARY_ROLE_LABELS[role] : '', character.tagline].filter(Boolean).join(' · ') || '未填写简介'}</small></div><button onClick={(event) => { event.stopPropagation(); if (joined) { if (canRemove) removeConversationMember(character.id) } else addConversationMember(character.id) }} disabled={joined && !canRemove}>{joined ? canRemove ? '移除' : '保留' : '＋ 加入'}</button></div>{joined && <div onClick={(event) => event.stopPropagation()}><MemberApiBinding channels={apiChannels} channelId={channel.id} modelName={activeConversation.participantModelNames?.[character.id] || channel.modelName} onChannelChange={(nextChannelId) => updateConversationMemberApi(character.id, nextChannelId)} onModelChange={(modelName) => updateConversationMemberModel(character.id, modelName)} /></div>}</article>
      })}</div>)}</div>
    })()}<div className="privacy-note">同一渠道可以给不同成员指定不同模型；不单独修改时使用该渠道的默认模型。已有消息与署名不会丢失。</div></section></div>}

    {phoneMenu && activeConversation?.phone && (() => {
      const target = messages.find((item) => item.id === phoneMenu.messageId)
      if (!target) return null
      const cleaned = target.role === 'assistant' ? cleanPhoneOutput(target.text) : target.text
      const marked = Boolean(activeConversation.bookmarks?.[String(target.id)])
      const isLast = target.id === messages[messages.length - 1]?.id
      const collect = target.phoneNotice ? null : stickerToCollect(target, phoneStickers, peekStickerAnim)
      const items = [
        ...(collect ? [{ key: 'sticker-add', label: collect.saved ? '已添加' : '添加', onSelect: () => { if (collect.saved) flashPhoneToast('已经在你的表情里了'); else void collectPhoneSticker(collect.dataUrl) } }] : []),
        { key: 'copy', label: '复制', onSelect: () => void copyMessage({ ...target, text: cleaned }) },
        { key: 'quote', label: '引用', onSelect: () => startQuoteReply(target) },
        { key: 'fav', label: marked ? '取消收藏' : '收藏', onSelect: () => updateBookmark(target.id, marked ? null : '') },
        ...(canRecallPhoneMessage(target) ? [{ key: 'recall', label: '撤回', onSelect: () => recallPhoneMessage(target) }] : []),
        ...(!isGenerating ? [{ key: 'delete', label: '删除', onSelect: () => deleteMessage(target) }] : []),
        ...(target.role === 'assistant' && !isGenerating ? [{ key: 'regen', label: '重新生成', onSelect: () => void regenerateMessage(target) }] : []),
        ...(target.role === 'assistant' && isLast && activeConversation.kind !== 'group' && !isGenerating ? [{ key: 'continue', label: '接着说', onSelect: () => void continueSingleTurn() }] : []),
        { key: 'more', label: '更多', onSelect: () => setMessageMenuId(target.id) },
      ]
      return <PhoneMessageMenu anchor={phoneMenu} items={items} onClose={() => setPhoneMenu(null)} reaction={target.phoneNotice ? undefined : { selected: target.reactions?.find((item) => item.by === 'user')?.emoji, onPick: (emoji) => reactToMessage(target.id, emoji) }} />
    })()}
    {phoneVoice && activeConversation?.phone && (() => {
      const conv = activeConversation
      const member = phoneVoice.group && phoneVoice.pat && !conv.phone?.dm && conv.participantIds?.includes(phoneVoice.pat.id) ? phoneVoice.pat : null
      const mute = member ? conv.phone?.mutes?.[member.id] : undefined
      const muted = Boolean(member && isPhoneMuted(conv.phone?.mutes, member.id))
      return <PhoneVoiceCard name={phoneVoice.name} voice={phoneVoice.voice} acts={phoneVoice.acts} onClose={() => setPhoneVoice(null)} onPat={phoneVoice.pat ? () => patNow(phoneVoice.pat!.name) : undefined}
        mute={member ? { muted, remaining: phoneMuteRemaining(mute), reason: mute?.reason } : undefined}
        onMute={member ? () => setPhoneMuteFor({ conversationId: conv.id, id: member.id, name: member.name }) : undefined}
        onUnmute={member ? () => setPhoneMemberMute(conv.id, member.id, null) : undefined}
        onKick={member ? () => setPhoneKickFor({ conversationId: conv.id, id: member.id, name: member.name }) : undefined} />
    })()}
    {phoneMuteFor && activeConversation?.id === phoneMuteFor.conversationId && (() => {
      const target = phoneMuteFor
      const mute = activeConversation.phone?.mutes?.[target.id]
      const muted = isPhoneMuted(activeConversation.phone?.mutes, target.id)
      return <PhoneMuteSheet key={`${target.conversationId}:${target.id}`} name={target.name} durations={PHONE_MUTE_DURATIONS} muted={muted ? { remaining: phoneMuteRemaining(mute), reason: mute?.reason } : null}
        onClose={() => setPhoneMuteFor(null)}
        onMute={(duration, reason) => { setPhoneMuteFor(null); setPhoneMemberMute(target.conversationId, target.id, duration, reason) }}
        onUnmute={() => { setPhoneMuteFor(null); setPhoneMemberMute(target.conversationId, target.id, null) }}
        onKick={activeConversation.participantIds?.includes(target.id) ? () => { setPhoneMuteFor(null); setPhoneKickFor(target) } : undefined}
        admin={(activeConversation.phone?.admins || []).includes(target.id)}
        onToggleAdmin={activeConversation.participantIds?.includes(target.id) && !activeConversation.phone?.dm ? () => { const convId = target.conversationId; setConversations((list) => list.map((item) => { if (item.id !== convId || !item.phone) return item; const cur = item.phone.admins || []; const next = cur.includes(target.id) ? cur.filter((id) => id !== target.id) : [...cur, target.id]; return { ...item, phone: { ...item.phone, admins: next.length ? next : undefined } } })); setPhoneMuteFor(null) } : undefined} />
    })()}
    {phoneKickFor && activeConversation?.id === phoneKickFor.conversationId && <PhoneKickSheet key={`${phoneKickFor.conversationId}:${phoneKickFor.id}`} name={phoneKickFor.name}
      onClose={() => setPhoneKickFor(null)}
      onKick={(reason) => { const target = phoneKickFor; setPhoneKickFor(null); kickPhoneMember(target.conversationId, target.id, reason) }} />}
    {menuMessage && <div className="message-menu-layer"><button className="drawer-backdrop" aria-label="关闭消息菜单" onClick={() => setMessageMenuId(null)} /><section className="message-action-sheet"><header><div><small>{menuMessage.role === 'assistant' ? '模型消息' : '用户消息'}</small><strong>消息操作</strong></div><button onClick={() => setMessageMenuId(null)}>×</button></header>{!menuMessage.phoneNotice && <ReactionPicker className="in-sheet" selected={menuMessage.reactions?.find((item) => item.by === 'user')?.emoji} onPick={(emoji) => { reactToMessage(menuMessage.id, emoji); setMessageMenuId(null) }} />}{activeConversation?.phone && <button onClick={() => startQuoteReply(menuMessage)}>引用回复</button>}{activeConversation?.phone && <button onClick={() => { updateBookmark(menuMessage.id, activeConversation.bookmarks?.[String(menuMessage.id)] ? null : ''); setMessageMenuId(null) }}>{activeConversation.bookmarks?.[String(menuMessage.id)] ? '取消收藏' : '收藏'}</button>}<button onClick={() => createStoryBranch(menuMessage)} disabled={isGenerating}>从这里另开剧情分线</button>{!activeConversation?.phone && <button onClick={() => postMessageToMoments(menuMessage)}>发到戏外论坛</button>}{activeConversation?.phone?.dm && <button onClick={() => forwardDmToGroup(menuMessage)}>转到群里</button>}{menuMessage.role === 'assistant' ? <><button onClick={() => regenerateMessage(menuMessage)} disabled={isGenerating}>重新生成（保留旧版）</button><button onClick={() => editAssistantMessage(menuMessage)} disabled={isGenerating}>编辑改写</button><button onClick={() => copyMessage(menuMessage)}>复制文本</button><button className="danger" onClick={() => withdrawMessage(menuMessage)} disabled={isGenerating}>撤回到这里</button><button className="danger" onClick={() => deleteMessage(menuMessage)} disabled={isGenerating}>仅删除此句</button></> : <>{activeConversation?.phone && canRecallPhoneMessage(menuMessage) && <button onClick={() => recallPhoneMessage(menuMessage)}>撤回</button>}<button onClick={() => editAndResendUserMessage(menuMessage)} disabled={isGenerating}>编辑并重新发送</button><button onClick={() => copyMessage(menuMessage)}>复制文本</button><button className="danger" onClick={() => deleteMessage(menuMessage)} disabled={isGenerating}>仅删除此句</button></>}</section></div>}
    {exportRange && (() => {
      const total = messages.length
      const clamp = (value: string) => Math.min(total, Math.max(1, Math.floor(Number(value)) || 1))
      const startNo = clamp(exportRange.start), endNo = clamp(exportRange.end)
      const preview = (no: number, label: number) => { const entry = messages[no - 1]; if (!entry) return ''; const who = entry.role === 'user' ? '我' : messageCharacterName(entry); const cleaned = cleanPhoneOutput(entry.text || ''); const text = cleaned || (containsPhoneReasoning(entry.text || '') ? '（内部分析已拦截）' : entry.text || ''); return `${label}. ${who}：${text.replace(/\s+/g, ' ').slice(0, 24) || '（图片/空）'}` }
      return <div className="message-editor-layer" role="dialog" aria-modal="true" aria-label="导出对话"><button className="drawer-backdrop" aria-label="取消导出" onClick={() => setExportRange(null)} /><form className="message-editor-sheet export-range-sheet" onSubmit={(event) => { event.preventDefault(); exportConversationTxt({ start: startNo, end: endNo }) }}><header><div><small>共 {total} 条消息</small><strong>导出对话 TXT</strong></div><button type="button" aria-label="关闭" onClick={() => setExportRange(null)}>×</button></header>
        <label className="export-range-select"><small>从哪条开始</small><select value={startNo} onChange={(event) => setExportRange({ ...exportRange, start: event.target.value })}>{messages.map((_, index) => <option key={index} value={index + 1}>{preview(index + 1, index + 1)}</option>)}</select></label>
        <label className="export-range-select"><small>到哪条结束</small><select value={endNo} onChange={(event) => setExportRange({ ...exportRange, end: event.target.value })}>{messages.map((_, index) => <option key={index} value={index + 1}>{preview(index + 1, index + 1)}</option>)}</select></label>
        <p className="export-range-count">将导出第 {Math.min(startNo, endNo)} ～ {Math.max(startNo, endNo)} 条，共 {Math.abs(endNo - startNo) + 1} 条</p>
        <footer><button type="button" onClick={() => exportConversationTxt()}>导出整份</button><button type="submit" className="primary" disabled={!total}>导出第 {Math.min(startNo, endNo)}–{Math.max(startNo, endNo)} 条</button></footer></form></div>
    })()}
    {messageEditor && <div className="message-editor-layer" role="dialog" aria-modal="true" aria-label={messageEditor.mode === 'assistant' ? '编辑模型消息' : '编辑后重新发送'}><button className="drawer-backdrop" aria-label="取消编辑" onClick={() => setMessageEditor(null)} /><form className="message-editor-sheet message-editor-tall" style={{ height: messageEditorHeight }} onSubmit={(event) => { event.preventDefault(); void saveMessageEditor() }}><header><div><small>{messageEditor.mode === 'assistant' ? '模型消息' : '用户消息'}</small><strong>{messageEditor.mode === 'assistant' ? '编辑改写' : '编辑后重新发送'}</strong></div><button type="button" aria-label="关闭编辑框" onClick={() => setMessageEditor(null)}>×</button></header><textarea autoFocus value={messageEditor.text} onChange={(event) => setMessageEditor({ ...messageEditor, text: event.target.value })} /><footer><button type="button" onClick={() => setMessageEditor(null)}>取消</button><button type="submit" className="primary" disabled={!messageEditor.text.trim() || (messageEditor.mode === 'resend' && isGenerating)}>{messageEditor.mode === 'assistant' ? '保存修改' : '重新发送'}</button></footer></form></div>}
    <Pet enabled={petEnabled} variant={petVariant} position={petPosition} onPositionChange={setPetPosition} containerRef={phoneCanvasRef} messageCount={messages.length} />
    {phoneLock && (page === 'phone' || (page === 'chat' && activeConversation?.phone)) && <PhoneLockScreen lock={phoneLock} avatar={characters.find((item) => item.id === phoneLock.byId)?.avatar} userName={phoneIdentity.name} onExpire={() => setPhoneLock(null)} onBreak={breakPhoneLock} onLeave={goHome} />}
  </main></div>
}

function PetSettings({ enabled, variant, onEnabledChange, onVariantChange, onReset }: { enabled: boolean; variant: PetVariant; onEnabledChange: (enabled: boolean) => void; onVariantChange: (variant: PetVariant) => void; onReset: () => void }) {
  return <section className="pet-settings-card"><div className="pet-settings-heading"><div><strong>桌宠 · 小挂件</strong><small>会自己慢慢爬，可拖动，点一下还会回应你。</small></div><button className={`pet-toggle ${enabled ? 'active' : ''}`} onClick={() => onEnabledChange(!enabled)} aria-pressed={enabled}><span /></button></div>{enabled && <><div className="pet-choice-grid">{PET_CHOICES.map((choice) => <button key={choice.id} className={variant === choice.id ? 'active' : ''} onClick={() => onVariantChange(choice.id)}><PetCritter variant={choice.id} /><span>{choice.name}</span></button>)}</div><button className="pet-reset-button" onClick={onReset}>让它回到右下角</button></>}</section>
}

/**
 * 人格窗口不在 App 的 state 里：挂一个 getter，备份时（Object.entries）才读，
 * 拿到点击那一刻的最新数据。还没从数据库读完时不覆盖，交给数据库快照。
 */
function withPersonaBackup(data: Record<string, unknown>) {
  if (!isPersonaStoreHydrated()) return data
  return Object.defineProperty(data, PERSONA_WINDOWS_KEY, { enumerable: true, get: () => getPersonaState() })
}

const UPDATE_HISTORY: ReadonlyArray<readonly [string, string]> = [
  ["v511", "🧾 表格记忆进了小手机和群剧情：小手机群聊、私聊和群剧情也会记下近况、关系、约定和东西在谁那；在聊天信息 ••• 里点「🧾 表格记忆」能看能改，也能单独关掉。"],
  ["v510", "🧾 表格记忆：长剧情单聊新增「表格记忆」，每次长记忆总结时顺手记下谁在哪、穿什么、心情、两人现在什么关系、谁答应了什么、东西在谁那，之后每轮都按这张表接戏；在「长记忆 → 🧾 表格记忆」里能看、能改、能锁行。"],
  ["v509", "🐠 两条小金鱼绕圈游，身后有水波纹：「睡莲游鲤」状态栏换成一红一白两条圆润小金鱼，游过的地方荡开水纹；安全模式里点「检查更新」或发了新版本后会自动退出安全模式。"],
  ["v508", "📅 日程生成请求只返回 JSON；聊天会按当天次数提示角色如何记录新安排，改满 3 次后自动停止提示。"],
  ["v507", "📅 修好日程跨天切换；重新生成真正请求模型；首条回复等待日程，角色可编辑/删除/修改今天日程并保留手改条目；私聊显示当前状态。"],
  ["v506", "📅 小手机新增角色日程：按北京时间按需生成，角色回复前知道当前/下一项，失败有兜底，日程页可查看。"],
  ["v505", "🛵 外卖进度右上角小窗 + 送达提醒。"],
  ["v504", "📋 签到每人每天只一次：群友不会再每条消息后面都挂一张「今日签到 +10」，模型抄的签到行直接吞掉、不加金币；每人每天（北京时间）只在第一次说话时签一次。"],
  ["v503", "💬 群里你说的每一句，要么有人回，要么留一行「点一下重试」：第一个人没接话（或只回了心声 / 空内容）会换个人接；还是没人就留可点的灰字。群友不再一排排模板式催你喝温水吃药：一人最多一句关心，别人说过的不再重复，你吐槽「模板」「别催」时大家接你的吐槽。"],
  ["v502", "💬 群里发了表情也有人接话了：模型不收图时自动只发文字再试；一个人没连上后面的人照样回；没连上会留一行「点一下重试」。"],
  ["v501", "🎏 状态栏新样式「睡莲游鲤」（••• → 显示与回复 → 状态栏样式）：湖面水墨、远山倒影、涟漪，小锦鲤绕着字游；默认还是角色卡原样。"],
  ["v500", "💬 群里又热闹了，也不那么卡了：你在群里说一句，不再只有一个人回完就冷场；粘贴发的表情动图单独存放，聊天记录变轻，打字、滚动、回复时都更顺。"],
  ["v499", "💌 他主动发来的话，一定会出现在窗口里：锁屏弹出来的「他想你了」那条，不管点没点通知、怎么打开 App，都会按推送时间补进他的独立窗口；「TA 会主动来找你」关掉后，他就真的不再自己发了（你们约好的事照常）。"],
  ["v498", "😊 表情像微信一样，点了直接发：在微信输入法里点表情（或复制一张表情），到小手机输入框长按「粘贴」就直接发出去；长按聊天里的表情点「添加」，就存进你的表情了。"],
  ["v497", "📢 论坛和群聊打通了：你在论坛发新帖，群里会出一行提醒；群友聊天时知道最近 24 小时论坛上谁评论了什么，更早的帖子聊到时也能想起来。"],
  ["v496", "🧧 以前撤回的红包也收回了：v495 之前撤回的红包不再挂在群里，群友也不会再看到它的发送人和祝福语。"],
  ["v495", "🎭 小手机群用其他身份发红包、转账、礼物、外卖、拍一拍，都以那个身份的名义发，不再露出本人名字；撤回红包连红包一起收回，「重新编辑」只回填你写的祝福语。"],
  ["v494", "📝 应用更新卡变短：只显示当前版本和最新提示，旧的更新说明收进默认折叠的「更早的更新」。"],
  ["v493", "📱 小手机私聊能「查 TA 的手机」了：私聊右上角 ••• → 聊天信息 →「📱 查 TA 的手机」，能翻 TA 的备忘录、搜索记录、购物车和订单、相册、微信聊天和最近通话，说不定藏着关于你的小秘密。一天内再打开还是同一份，右上角 ↻ 重新生成；打开「让 TA 知道我查过」，TA 下次回你时会发现。"],
  ["v492", "🏃 小手机群聊加「接力裁判」：群友说完一句，按谁被点名、谁被问到、谁被怼了、话题跟谁有关来决定下一个谁接，可以来回拌几句嘴，没人该接就停；你一说话（本人或其他身份）马上打断重新判定。群设置里能关，还能调「接力上限」（你不说话时最多连着说几句，默认 6）。不多花 token。"],
  ["v491", "🩹 修小手机进去后页面来回跳、聊天信息里点不动和返回不了。"],
  ["v490", "🫧 切换身份改成屏幕边上的浮动小圆点，能拖到左右两边，点一下就切；输入框不再被挤。"],
  ["v489", "🎭 小手机群能用「其他身份」说话了：群里点右上角 ••• →「我的其他身份」新建一个（名字、头像、性别、简介），回到群里点输入框左边的小头像就能切换用谁说话，大家会把 TA 当成另一个真人群友、不知道是你。"],
  ["v488", "⚡ 小手机提速：点心声、打字、滚动时不再把整页几十条消息重算一遍，桌宠溜达也不再隔几秒卡一下。"],
  ["v487", "↩️ 小手机看完「模型发送内容」点返回直接回聊天，不再卡在设置页。"],
  ["v486", "🪶 修好：剧情档案也按「提到谁才推全份」瘦身了（v485 只瘦了人设）。"],
  ["v485", "🪶 小手机瘦身：群友的完整人设和剧情档案不再每条都带，平时只带一句简介，最近几条里提到谁才推谁的全份，省 token 也不再像背书。"],
  ["v484", "🖼️ 独立窗口点＋直接选图，不再多弹一层（礼物在设置抽屉「礼物架」）；平铺版图片单独一个气泡；📊 小手机「聊天信息」里能看模型发送内容，各块占多少字一目了然。"],
  ["v483", "🪙 小手机里的「积分」全部改叫「金币」，排行榜也成了金币榜；之前攒的数照旧。"],
  ["v482", "🖼️ 小手机里大家知道彼此头像长啥样了（包括你的）：每张头像只看一次记成一句话，换头像他们也会发现。"],
  ["v481", "🗳️ 群里能发起投票了：「＋」→ 投票，群友按性格投一票还会说句理由，你点卡片投自己的。只是投票，结果不会自动执行。"],
  ["v480", "🕵️ 谁是卧底词库从 78 组扩到 557 组。"],
  ["v479", "🃏 群友闲着时偶尔会张罗开局（锄大地 / 谁是卧底），群里出邀请卡，你点「来！」就开，同一个群 3 小时最多一次。"],
  ["v478", "💬 锄大地、谁是卧底面板上方多了群聊小窗，不用收起也能看大家说话。"],
  ["v477", "之前点的外卖也不再被群友当成赊账。"],
  ["v476", "🛵 你点的外卖不再标「赊账」，进度字改短不再挤在一起。"],
  ["v475", "⌨️ 点外卖时备注框不再被键盘压住。"],
  ["v474", "🛵 小手机新加外卖：他会在你饿了、熬夜、下雨时给你点，你也能点「＋」→ 外卖给他点，用金币付，进度自己走到送达。"],
  ["v473", "2026.12.28 🕵️ 小手机群聊新加「谁是卧底」：点「＋」→ 谁是卧底，挑 3–7 个群友（你默认也上桌，可以勾掉只当主持），程序私下发词，每轮按顺序一人一句描述，轮到你就直接在群里发一句；描述完在面板上投票，平票加赛一次；结束公布双方的词，赢家每人 +5、输家 −5 金币。群友只知道自己的词，围观的谁的词都不知道。"],
  ["v472", "⏳ 离开 20 分钟以上再回小手机说话，会先弹一条「离开了多久」；这段时间去过谁的独立窗口，只有他本人私下知道；窗口里的他也知道你刚从哪个群过来。长剧情右侧设置新增「戏里也记得戏外」（默认开）。"],
  ["v471", "🎯 锄大地输家二选一：赢家出惩罚（你赢了自己写，群友赢了由他用自己的口吻出），输家选扣分或认罚照做；认罚的不扣分。"],
  ["v470", "锄大地打完真扣真加金币（按剩牌算，剩 10 张以上翻倍、13 张翻三倍）；金币里多了「我的金币」可以自己设。"],
  ["v469", "小手机群聊新加「锄大地」：点输入框左边「＋」→ 锄大地，挑 3 个群友上桌，方块 3 先出、2 最大，群友边打边说话，没上桌的在旁边起哄；可以收起回群聊，点顶上横幅回牌桌。"],
  ["v468", "🧧 红包、转账额度上限 50 万金币。"],
]

function UpdateCard() {
  const [state, setState] = useState<'idle' | 'checking' | 'error'>('idle')
  const refresh = async () => {
    setState('checking')
    try {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration('/wewei-role-site/')
        await registration?.update()
        if (registration?.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' })
        const cacheNames = await caches.keys()
        await Promise.all(cacheNames.filter((name) => name.startsWith('weijing-')).map((name) => caches.delete(name)))
      }
      const url = new URL(window.location.href)
      url.searchParams.set('_refresh', Date.now().toString())
      window.location.replace(url.toString())
    } catch (error) {
      console.error('更新失败', error)
      setState('error')
    }
  }

  return <section className="update-card settings-group"><strong>应用更新</strong><p>主动检查并拉取最新网页版本，不会删除角色、聊天记录或本地设置。</p><div className="update-notes"><small className="update-current">当前版本：v512 · 2027.01.02</small><p className="update-highlight">⏎ 小手机键盘右下角直接发送 / 冒泡</p><small className="update-latest">小手机里键盘右下角那个键变成「发送」：有字就发出去；输入框空着按一下，群里就接着有人冒泡（和空着点发送一样），每按一次再冒一轮。中文还在打拼音时按它只是确认字，不会发。</small><details className="update-history"><summary>更早的更新</summary><ul>{UPDATE_HISTORY.map(([version, text]) => <li key={version}><b>{version}</b>{text}</li>)}</ul></details></div><button onClick={refresh} disabled={state === 'checking'}>{state === 'checking' ? '正在检查更新…' : state === 'error' ? '更新失败，点我重试' : '强制刷新到最新版'}</button></section>
}

function PersonaPage({ identities, selectedId, isBound, onSelect, onAdd, onDelete, onUpdate, onBack }: { identities: UserIdentity[]; selectedId: string; isBound: boolean; onSelect: (id: string) => void; onAdd: () => void; onDelete: (id: string) => void; onUpdate: (patch: Partial<UserIdentity>) => void; onBack: () => void }) {
  const selected = identities.find((item) => item.id === selectedId) || identities[0]
  if (!selected) return null
  return <><BackHeader title="用户身份" onBack={onBack} action={<span className="saved-label">自动保存</span>} /><section className="content-stack persona-page"><div className="persona-heading"><div><strong>我的身份库</strong><small>{isBound ? '当前身份已绑定这段对话，切换角色不会串用。' : '选择后会绑定到当前对话。'}</small></div><button className="soft-button" onClick={onAdd}>＋ 新建</button></div><div className="persona-tabs">{identities.map((item) => <button key={item.id} className={item.id === selected.id ? 'active' : ''} onClick={() => onSelect(item.id)}>{item.avatar ? <img src={item.avatar} alt="" /> : <span>{item.name.slice(-1) || '惟'}</span>}<div><strong>{item.name || '未命名身份'}</strong><small>{item.id === selected.id ? '当前对话使用' : '点按切换'}</small></div></button>)}</div><div className="persona-editor"><div className="identity-avatar-editor"><div>{selected.avatar ? <img src={selected.avatar} alt="用户头像" /> : <span>{selected.name.slice(-1) || '惟'}</span>}</div><label className="soft-button">选择用户头像<input type="file" accept="image/*" onChange={async (event) => { const file = event.target.files?.[0]; if (file) onUpdate({ avatar: await imageThumbnail(file) }) }} /></label>{selected.avatar && <button className="text-button" onClick={() => onUpdate({ avatar: '' })}>移除</button>}</div><label>名称<input value={selected.name} onChange={(event) => onUpdate({ name: event.target.value })} /></label><label>用户身份内容<textarea rows={14} value={selected.description} onChange={(event) => onUpdate({ description: event.target.value })} placeholder="填写该身份的人设、背景和关系……" /></label>{identities.length > 1 && <button className="danger-link persona-delete" onClick={() => onDelete(selected.id)}>删除这个身份</button>}</div><div className="privacy-note">每段对话会记住自己选择的身份。顾荒可以使用苏禾，程妄或其他角色可以选择另一位女主，互不覆盖。</div></section></>
}

function EditablePage({ title, value, onChange, onBack, name, onName, avatar, onAvatar, description, note, fieldLabel, placeholder }: { title: string; value: string; onChange: (value: string) => void; onBack: () => void; name?: string; onName?: (value: string) => void; avatar?: string; onAvatar?: (value: string) => void; description?: string; note?: string; fieldLabel?: string; placeholder?: string }) {
  return <><BackHeader title={title} onBack={onBack} action={<span className="saved-label">自动保存</span>} /><section className="content-stack form-stack">{description && <div className="privacy-note"><strong>{title}</strong><span>{description}</span></div>}{onAvatar && <div className="identity-avatar-editor"><div>{avatar ? <img src={avatar} alt="用户头像" /> : <span>{name?.slice(-1) || '惟'}</span>}</div><label className="soft-button">选择用户头像<input type="file" accept="image/*" onChange={async (event) => { const file = event.target.files?.[0]; if (file) onAvatar(await imageThumbnail(file)) }} /></label>{avatar && <button className="text-button" onClick={() => onAvatar('')}>移除</button>}</div>}{onName && <label>名称<input value={name} onChange={(e) => onName(e.target.value)} /></label>}<label>{fieldLabel || `${title}内容`}<textarea rows={14} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || `填写${title}内容……`} /></label><div className="privacy-note">{note || '内容会自动保存在当前设备。'}</div></section></>
}

function RangeRow({ label, hint, value, min, max, step, format, onChange }: { label: string; hint?: string; value: number; min: number; max: number; step: number; format?: (value: number) => string; onChange: (value: number) => void }) {
  return <div className="range-row"><div><strong>{label}</strong>{hint && <small>{hint}</small>}</div><div className="range-controls"><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /><output>{format ? format(value) : Number.isInteger(value) ? value : value.toFixed(2)}</output></div></div>
}

export default App
