import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StoryCard } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { useSettings } from '@/context/settings-context';
import { useStoryGenerator } from '@/hooks/use-story-generator';
import { useTheme } from '@/hooks/use-theme';
import type { MusicEntityType } from '@/types/story';
import { isSingleCharEdit, parseArtistAndTitle } from '@/utils/parse-entity-input';

type PasteTarget = 'entity' | 'artist' | 'custom';

function formatUsdCost(cost: number): string {
  if (cost === 0) return '$0.00';
  if (cost < 0.0001) return `$${cost.toFixed(6)}`;
  if (cost < 0.01) return `$${cost.toFixed(5)}`;
  return `$${cost.toFixed(4)}`;
}

export default function StoryScreen() {
  const theme = useTheme();
  const { settings } = useSettings();
  const {
    status,
    activeAction,
    isLoading,
    result,
    error,
    generateForEntity,
    generateRandom,
    applyCustomText,
    clearError,
  } = useStoryGenerator();

  const [entityType, setEntityType] = useState<MusicEntityType>('song');
  const [entityName, setEntityName] = useState('');
  const [artistName, setArtistName] = useState('');
  const [customText, setCustomText] = useState('');
  const [pastedField, setPastedField] = useState<PasteTarget | null>(null);
  const [clipboardHint, setClipboardHint] = useState<string | null>(null);
  const [copiedResult, setCopiedResult] = useState(false);

  const pasteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handlePaste = useCallback(
    async (target: PasteTarget) => {
      setClipboardHint(null);
      try {
        const text = await Clipboard.getStringAsync();
        const value = text.trim();
        if (!value) {
          setClipboardHint('Clipboard is empty or paste permission was denied.');
          return;
        }
        if (target === 'entity') {
          const extracted = parseArtistAndTitle(value);
          if (extracted) {
            setEntityName(extracted.title);
            setArtistName(extracted.artist);
          } else {
            setEntityName(value);
          }
          clearError();
        } else if (target === 'artist') {
          setArtistName(value);
        } else {
          setCustomText(text);
          clearError();
        }
        setPastedField(target);
        if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
        pasteTimerRef.current = setTimeout(() => {
          setPastedField(null);
        }, 1600);
      } catch {
        setClipboardHint('Could not read from clipboard.');
      }
    },
    [clearError]
  );

  const handleCopyResult = useCallback(async () => {
    if (!result?.content) return;
    try {
      await Clipboard.setStringAsync(result.content);
      setCopiedResult(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedResult(false);
      }, 1800);
    } catch {
      // Ignore clipboard write errors.
    }
  }, [result]);

  const handleEntityNameChange = useCallback(
    (nextText: string) => {
      const shouldExtract =
        artistName.trim().length === 0 || !isSingleCharEdit(entityName, nextText);
      if (shouldExtract) {
        const parsed = parseArtistAndTitle(nextText);
        if (parsed) {
          setEntityName(parsed.title);
          setArtistName(parsed.artist);
          if (error) clearError();
          return;
        }
      }
      setEntityName(nextText);
      if (error) clearError();
    },
    [artistName, clearError, entityName, error]
  );

  const resolveEntityInputs = useCallback(() => {
    if (artistName.trim().length === 0) {
      const parsed = parseArtistAndTitle(entityName);
      if (parsed) {
        setEntityName(parsed.title);
        setArtistName(parsed.artist);
        return parsed;
      }
    }
    return { title: entityName, artist: artistName };
  }, [artistName, entityName]);

  const handleEditAsCustom = useCallback(() => {
    if (!result) return;
    setEntityType(result.entity.type);
    setEntityName(result.entity.appleMusicTitle ?? result.entity.title);
    setArtistName(result.entity.appleMusicArtist ?? result.entity.artist);
    setCustomText(result.content);
    clearError();
  }, [clearError, result]);

  const inputStyle = [
    styles.input,
    {
      backgroundColor: theme.background,
      color: theme.text,
      borderColor: theme.backgroundSelected,
    },
  ];

  const entityLabel = entityType === 'song' ? 'Song Name' : 'Album Name';
  const entityPlaceholder =
    entityType === 'song' ? 'e.g. Bohemian Rhapsody' : 'e.g. Random Access Memories';

  const statusText =
    status === 'generating_ai'
      ? activeAction === 'random'
        ? 'Picking a random song or album...'
        : activeAction === 'fact'
          ? `Asking AI for a ${entityType} fact...`
          : activeAction === 'meaning'
            ? `Asking AI for the meaning of this ${entityType}...`
            : `Asking AI for a ${entityType} story...`
      : status === 'fetching_artwork'
        ? 'Fetching Apple Music artwork...'
        : null;

  const missingArtwork =
    result && status === 'success' && (!result.entity.artworkUrl || Boolean(result.entity.error));

  const renderPasteButton = (target: PasteTarget, label = 'Paste') => {
    const isPasted = pastedField === target;
    return (
      <Pressable
        onPress={() => handlePaste(target)}
        style={({ pressed }) => [
          styles.pasteButton,
          { backgroundColor: theme.backgroundSelected },
          pressed && styles.dimmed,
        ]}>
        <Ionicons
          name={isPasted ? 'checkmark' : 'clipboard-outline'}
          size={15}
          color={isPasted ? '#30a46c' : theme.text}
        />
        <ThemedText
          type="small"
          style={[styles.pasteLabel, { color: isPasted ? '#30a46c' : theme.text }]}>
          {isPasted ? 'Pasted' : label}
        </ThemedText>
      </Pressable>
    );
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <ThemedText type="subtitle">Story</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Create a shareable card with Apple Music artwork and a fact, story, or your own
                text.
              </ThemedText>
            </View>

            {/* Input Form */}
            <View style={[styles.formCard, { backgroundColor: theme.backgroundElement }]}>
              {/* Song | Album Toggle */}
              <View style={styles.fieldGroup}>
                <ThemedText type="smallBold">Type</ThemedText>
                <View style={[styles.segmentedControl, { backgroundColor: theme.background }]}>
                  {(['song', 'album'] as const).map((type) => {
                    const selected = entityType === type;
                    return (
                      <Pressable
                        key={type}
                        onPress={() => setEntityType(type)}
                        style={[
                          styles.segmentButton,
                          selected && { backgroundColor: theme.text },
                        ]}>
                        <Ionicons
                          name={type === 'song' ? 'musical-note-outline' : 'disc-outline'}
                          size={16}
                          color={selected ? theme.background : theme.textSecondary}
                        />
                        <ThemedText
                          type="smallBold"
                          style={{ color: selected ? theme.background : theme.textSecondary }}>
                          {type === 'song' ? 'Song' : 'Album'}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Entity Name Input */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <ThemedText type="smallBold">{entityLabel}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    Supports &quot;Artist - Title&quot;
                  </ThemedText>
                </View>
                <View style={styles.inputRow}>
                  <TextInput
                    value={entityName}
                    onChangeText={handleEntityNameChange}
                    placeholder={entityPlaceholder}
                    placeholderTextColor={theme.textSecondary}
                    autoCorrect={false}
                    style={[inputStyle, styles.inputFlex]}
                  />
                  {renderPasteButton('entity')}
                </View>
              </View>

              {/* Artist Input */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <ThemedText type="smallBold">Artist</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    Optional for AI
                  </ThemedText>
                </View>
                <View style={styles.inputRow}>
                  <TextInput
                    value={artistName}
                    onChangeText={setArtistName}
                    placeholder="e.g. Daft Punk"
                    placeholderTextColor={theme.textSecondary}
                    autoCorrect={false}
                    style={[inputStyle, styles.inputFlex]}
                  />
                  {renderPasteButton('artist')}
                </View>
              </View>

              {/* Custom Text Multiline Input */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <View style={styles.labelTitleGroup}>
                    <ThemedText type="smallBold">Custom Text</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      (optional)
                    </ThemedText>
                  </View>
                  <View style={styles.customHeaderActions}>
                    {customText.length > 0 ? (
                      <Pressable
                        onPress={() => setCustomText('')}
                        style={({ pressed }) => [
                          styles.clearButton,
                          { backgroundColor: theme.backgroundSelected },
                          pressed && styles.dimmed,
                        ]}>
                        <ThemedText type="small">Clear</ThemedText>
                      </Pressable>
                    ) : null}
                    {renderPasteButton('custom')}
                  </View>
                </View>
                <TextInput
                  value={customText}
                  onChangeText={setCustomText}
                  multiline
                  textAlignVertical="top"
                  placeholder="Paste your own fact, quote, or story..."
                  placeholderTextColor={theme.textSecondary}
                  style={[inputStyle, styles.multilineInput]}
                />
                {customText.trim().length > 0 ? (
                  <Pressable
                    onPress={() => {
                      const { title, artist } = resolveEntityInputs();
                      applyCustomText({
                        entityType,
                        title,
                        artist,
                        customText,
                      });
                    }}
                    disabled={isLoading || entityName.trim().length === 0}
                    style={({ pressed }) => [
                      styles.customApplyButton,
                      { backgroundColor: theme.backgroundSelected },
                      (pressed || isLoading || entityName.trim().length === 0) && styles.dimmed,
                    ]}>
                    {isLoading && activeAction === 'custom' ? (
                      <ActivityIndicator size="small" color={theme.text} />
                    ) : (
                      <Ionicons name="create-outline" size={16} color={theme.text} />
                    )}
                    <ThemedText type="smallBold">Use Custom Text</ThemedText>
                  </Pressable>
                ) : null}
              </View>

              {clipboardHint ? (
                <ThemedText type="small" style={styles.warningText}>
                  {clipboardHint}
                </ThemedText>
              ) : null}

              {/* Action Buttons Row */}
              <View style={styles.actionsRow}>
                <Pressable
                  onPress={() => {
                    const { title, artist } = resolveEntityInputs();
                    generateForEntity({
                      entityType,
                      title,
                      artist,
                      kind: 'fact',
                    });
                  }}
                  disabled={isLoading}
                  style={({ pressed }) => [
                    styles.actionButton,
                    { backgroundColor: theme.text },
                    (pressed || isLoading) && styles.dimmed,
                  ]}>
                  {isLoading && activeAction === 'fact' ? (
                    <ActivityIndicator size="small" color={theme.background} />
                  ) : (
                    <Ionicons name="bulb-outline" size={17} color={theme.background} />
                  )}
                  <ThemedText type="smallBold" style={{ color: theme.background }}>
                    Fact
                  </ThemedText>
                </Pressable>

                <Pressable
                  onPress={() => {
                    const { title, artist } = resolveEntityInputs();
                    generateForEntity({
                      entityType,
                      title,
                      artist,
                      kind: 'story',
                    });
                  }}
                  disabled={isLoading}
                  style={({ pressed }) => [
                    styles.actionButton,
                    { backgroundColor: theme.text },
                    (pressed || isLoading) && styles.dimmed,
                  ]}>
                  {isLoading && activeAction === 'story' ? (
                    <ActivityIndicator size="small" color={theme.background} />
                  ) : (
                    <Ionicons name="book-outline" size={17} color={theme.background} />
                  )}
                  <ThemedText type="smallBold" style={{ color: theme.background }}>
                    Story
                  </ThemedText>
                </Pressable>

                <Pressable
                  onPress={() => {
                    const { title, artist } = resolveEntityInputs();
                    generateForEntity({
                      entityType,
                      title,
                      artist,
                      kind: 'meaning',
                    });
                  }}
                  disabled={isLoading}
                  style={({ pressed }) => [
                    styles.actionButton,
                    { backgroundColor: theme.text },
                    (pressed || isLoading) && styles.dimmed,
                  ]}>
                  {isLoading && activeAction === 'meaning' ? (
                    <ActivityIndicator size="small" color={theme.background} />
                  ) : (
                    <Ionicons name="sparkles-outline" size={17} color={theme.background} />
                  )}
                  <ThemedText type="smallBold" style={{ color: theme.background }}>
                    Meaning
                  </ThemedText>
                </Pressable>

                <Pressable
                  onPress={generateRandom}
                  disabled={isLoading}
                  style={({ pressed }) => [
                    styles.actionButton,
                    { backgroundColor: theme.backgroundSelected },
                    (pressed || isLoading) && styles.dimmed,
                  ]}>
                  {isLoading && activeAction === 'random' ? (
                    <ActivityIndicator size="small" color={theme.text} />
                  ) : (
                    <Ionicons name="shuffle-outline" size={17} color={theme.text} />
                  )}
                  <ThemedText type="smallBold">Random</ThemedText>
                </Pressable>
              </View>

              {statusText ? (
                <View style={styles.statusRow}>
                  <ActivityIndicator size="small" color={theme.textSecondary} />
                  <ThemedText type="small" themeColor="textSecondary">
                    {statusText}
                  </ThemedText>
                </View>
              ) : null}
            </View>

            {/* Meta Status */}
            {result ? (
              <View style={styles.metaStatusBlock}>
                {missingArtwork ? (
                  <ThemedText type="small" style={styles.warningText}>
                    {result.entity.error ?? 'Artwork not found on Apple Music'}
                  </ThemedText>
                ) : null}
                {typeof result.costUsd === 'number' ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.costText}>
                    AI query cost: {formatUsdCost(result.costUsd)}
                  </ThemedText>
                ) : null}
              </View>
            ) : null}

            {/* Error Box */}
            {error ? (
              <View style={[styles.errorBox, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="smallBold" style={styles.warningText}>
                  Could not build story card
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {error}
                </ThemedText>
              </View>
            ) : null}

            {/* Result Card */}
            {result ? (
              <View style={styles.resultSection}>
                <View style={styles.cardContainer}>
                  <StoryCard
                    result={result}
                    isLoadingArtwork={status === 'fetching_artwork'}
                    useArtworkColors={settings.useArtworkColors}
                  />
                </View>

                <View style={styles.utilityRow}>
                  <Pressable
                    onPress={handleCopyResult}
                    style={({ pressed }) => [
                      styles.utilityButton,
                      { backgroundColor: theme.backgroundElement },
                      pressed && styles.dimmed,
                    ]}>
                    <Ionicons
                      name={copiedResult ? 'checkmark' : 'copy-outline'}
                      size={16}
                      color={copiedResult ? '#30a46c' : theme.text}
                    />
                    <ThemedText
                      type="smallBold"
                      style={{ color: copiedResult ? '#30a46c' : theme.text }}>
                      {copiedResult ? 'Copied Text' : 'Copy Text'}
                    </ThemedText>
                  </Pressable>

                  <Pressable
                    onPress={handleEditAsCustom}
                    style={({ pressed }) => [
                      styles.utilityButton,
                      { backgroundColor: theme.backgroundElement },
                      pressed && styles.dimmed,
                    ]}>
                    <Ionicons name="create-outline" size={16} color={theme.text} />
                    <ThemedText type="smallBold">Edit as Custom</ThemedText>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={[styles.emptyState, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="default" themeColor="textSecondary" style={styles.emptyStateText}>
                  Enter a {entityType} and tap Fact, Story, or Meaning, paste custom text, or tap
                  Random for a surprise music card.
                </ThemedText>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  scrollContent: {
    paddingHorizontal: Spacing.four,
    paddingTop: TopTabInset + Spacing.three,
    paddingBottom: BottomTabInset + Spacing.five,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.one,
  },
  formCard: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  fieldGroup: {
    gap: Spacing.one + 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  labelTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  customHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: Spacing.two,
    padding: 4,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two - 2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    fontSize: 15,
  },
  inputFlex: {
    flex: 1,
    minWidth: 0,
  },
  multilineInput: {
    minHeight: 96,
    lineHeight: 20,
  },
  pasteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.three - 4,
    paddingVertical: Spacing.two + 2,
    borderRadius: Spacing.two,
  },
  pasteLabel: {
    fontWeight: '600',
  },
  clearButton: {
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  customApplyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two + 2,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  actionButton: {
    flex: 1,
    minWidth: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.three,
    minHeight: 48,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  metaStatusBlock: {
    gap: 2,
    paddingHorizontal: Spacing.one,
  },
  warningText: {
    color: '#e5484d',
  },
  costText: {
    fontSize: 12,
  },
  errorBox: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.one,
    borderWidth: 1,
    borderColor: '#e5484d',
  },
  resultSection: {
    gap: Spacing.three,
    alignItems: 'center',
  },
  cardContainer: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  utilityRow: {
    width: '100%',
    maxWidth: 440,
    flexDirection: 'row',
    gap: Spacing.two,
  },
  utilityButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.two + 2,
  },
  emptyState: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStateText: {
    textAlign: 'center',
  },
  dimmed: {
    opacity: 0.6,
  },
});
