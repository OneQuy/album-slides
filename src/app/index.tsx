import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AlbumCard, type AlbumCardHandle } from '@/components/album-card';
import { CopyableField } from '@/components/copyable-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSettings } from '@/context/settings-context';
import { useGenerateAlbumSlides } from '@/hooks/use-generate-album-slides';
import { useTheme } from '@/hooks/use-theme';

function formatUsdCost(cost: number): string {
  if (cost === 0) return '$0.00';
  if (cost < 0.0001) return `$${cost.toFixed(6)}`;
  if (cost < 0.01) return `$${cost.toFixed(5)}`;
  return `$${cost.toFixed(4)}`;
}

export default function HomeScreen() {
  const theme = useTheme();
  const { settings } = useSettings();
  const { status, isLoading, result, error, generate } = useGenerateAlbumSlides();

  const cardRefs = useRef<(AlbumCardHandle | null)[]>([]);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [saveAllStatus, setSaveAllStatus] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [useArtworkColors, setUseArtworkColors] = useState(false);
  const copyAllTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyAllTimerRef.current) {
        clearTimeout(copyAllTimerRef.current);
      }
    };
  }, []);

  const handleCopyAllText = useCallback(async () => {
    if (!result) return;
    const textPayload = [
      result.title,
      result.shortDescription,
      result.longDescription,
      result.hashtags,
    ]
      .filter((part) => part.trim().length > 0)
      .join('\n\n');

    try {
      await Clipboard.setStringAsync(textPayload);
      setCopiedAll(true);
      if (copyAllTimerRef.current) {
        clearTimeout(copyAllTimerRef.current);
      }
      copyAllTimerRef.current = setTimeout(() => {
        setCopiedAll(false);
      }, 1800);
    } catch {
      // Ignore clipboard write errors.
    }
  }, [result]);

  const albumLabel = settings.albumCount === 1 ? 'Album' : 'Albums';
  const statusLabel =
    status === 'generating_topic'
      ? 'Asking AI for a random topic...'
      : status === 'fetching_covers'
        ? 'Fetching Apple Music album covers...'
        : null;

  const handleSaveAll = useCallback(async () => {
    if (!result || isSavingAll || status !== 'success') return;

    setIsSavingAll(true);
    setSaveAllStatus(null);

    let savedCount = 0;
    try {
      for (let i = 0; i < result.albums.length; i += 1) {
        const handle = cardRefs.current[i];
        if (!handle) continue;
        setSaveAllStatus(`Saving ${i + 1}/${result.albums.length}...`);
        await handle.saveAsJpg();
        savedCount += 1;
      }
      setSaveAllStatus(`Saved ${savedCount} JPG ${savedCount === 1 ? 'image' : 'images'}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save all images.';
      setSaveAllStatus(message);
    } finally {
      setIsSavingAll(false);
    }
  }, [isSavingAll, result, status]);

  const notFoundCount =
    result && status === 'success'
      ? result.albums.filter((album) => !album.artworkUrl || Boolean(album.error)).length
      : 0;

  const columns = Platform.OS === 'web' ? settings.webColumns : settings.mobileColumns;

  const albumRows = result
    ? Array.from({ length: Math.ceil(result.albums.length / columns) }, (_, rowIndex) =>
        result.albums.slice(rowIndex * columns, rowIndex * columns + columns)
      )
    : [];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <ThemedText type="subtitle">Album Slides</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Generate a random music topic and fetch {settings.albumCount} Apple Music album{' '}
              {settings.albumCount === 1 ? 'cover' : 'covers'}.
            </ThemedText>
          </View>

          <Pressable
            onPress={() => {
              setSaveAllStatus(null);
              generate();
            }}
            disabled={isLoading}
            style={({ pressed }) => [
              styles.generateButton,
              { backgroundColor: theme.text },
              (pressed || isLoading) && styles.generateButtonDisabled,
            ]}>
            {isLoading ? (
              <View style={styles.buttonLoadingRow}>
                <ActivityIndicator color={theme.background} size="small" />
                <ThemedText
                  type="default"
                  style={[styles.generateButtonText, { color: theme.background }]}>
                  {statusLabel}
                </ThemedText>
              </View>
            ) : (
              <ThemedText
                type="default"
                style={[styles.generateButtonText, { color: theme.background }]}>
                {result
                  ? 'Generate Another Topic'
                  : `Generate ${settings.albumCount} ${albumLabel}`}
              </ThemedText>
            )}
          </Pressable>

          {result ? (
            <View style={styles.metaStatusBlock}>
              {notFoundCount > 0 ? (
                <ThemedText type="small" style={styles.notFoundWarning}>
                  {notFoundCount} {notFoundCount === 1 ? 'album' : 'albums'} not found on Apple
                  Music
                </ThemedText>
              ) : null}
              {typeof result.costUsd === 'number' ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.costText}>
                  AI query cost: {formatUsdCost(result.costUsd)}
                </ThemedText>
              ) : null}
            </View>
          ) : null}

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold" style={styles.errorTitle}>
                Could not generate slides
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {error}
              </ThemedText>
            </View>
          ) : null}

          {result ? (
            <View style={styles.resultSection}>
              <View style={[styles.topicCard, { backgroundColor: theme.backgroundElement }]}>
                <CopyableField
                  label="Title"
                  value={result.title}
                  textType="subtitle"
                  textStyle={styles.topicTitle}
                />
                <View style={[styles.divider, { backgroundColor: theme.backgroundSelected }]} />
                <CopyableField
                  label="Short Description"
                  value={result.shortDescription}
                  textType="default"
                  extraActions={
                    result.hashtags
                      ? [
                          {
                            id: 'short-with-hashtags',
                            label: 'Copy with hashtags',
                            value: `${result.shortDescription}\n${result.hashtags}`,
                          },
                        ]
                      : undefined
                  }
                />
                <View style={[styles.divider, { backgroundColor: theme.backgroundSelected }]} />
                <CopyableField
                  label="Long Description"
                  value={result.longDescription}
                  textType="small"
                  textColor="textSecondary"
                  extraActions={
                    result.hashtags
                      ? [
                          {
                            id: 'long-with-hashtags',
                            label: 'Copy with hashtags',
                            value: `${result.longDescription}\n${result.hashtags}`,
                          },
                        ]
                      : undefined
                  }
                />
                {result.hashtags ? (
                  <>
                    <View
                      style={[styles.divider, { backgroundColor: theme.backgroundSelected }]}
                    />
                    <CopyableField
                      label="Hashtags"
                      value={result.hashtags}
                      textType="small"
                      textColor="textSecondary"
                    />
                  </>
                ) : null}

                <View style={[styles.divider, { backgroundColor: theme.backgroundSelected }]} />
                <Pressable
                  onPress={handleCopyAllText}
                  style={({ pressed }) => [
                    styles.copyJsonButton,
                    { backgroundColor: theme.backgroundSelected },
                    pressed && styles.generateButtonDisabled,
                  ]}>
                  <Ionicons
                    name={copiedAll ? 'checkmark' : 'copy-outline'}
                    size={16}
                    color={copiedAll ? '#30a46c' : theme.text}
                  />
                  <ThemedText
                    type="smallBold"
                    style={{ color: copiedAll ? '#30a46c' : theme.text }}>
                    {copiedAll ? 'Copied All' : 'Copy All Text'}
                  </ThemedText>
                </Pressable>
              </View>

              {status === 'success' ? (
                <View style={styles.saveAllRow}>
                  <Pressable
                    onPress={handleSaveAll}
                    disabled={isSavingAll}
                    style={({ pressed }) => [
                      styles.saveAllButton,
                      { backgroundColor: theme.backgroundElement },
                      (pressed || isSavingAll) && styles.generateButtonDisabled,
                    ]}>
                    {isSavingAll ? (
                      <ActivityIndicator size="small" color={theme.text} />
                    ) : (
                      <Ionicons name="images-outline" size={18} color={theme.text} />
                    )}
                    <ThemedText type="smallBold">
                      {isSavingAll
                        ? (saveAllStatus ?? 'Saving...')
                        : `Save All ${result.albums.length} Cards as JPG`}
                    </ThemedText>
                  </Pressable>
                  {!isSavingAll && saveAllStatus ? (
                    <ThemedText type="small" themeColor="textSecondary" style={styles.saveAllHint}>
                      {saveAllStatus}
                    </ThemedText>
                  ) : null}

                  <View style={styles.colorToggleRow}>
                    <Pressable
                      onPress={() => setUseArtworkColors(false)}
                      style={({ pressed }) => [
                        styles.colorToggleButton,
                        {
                          backgroundColor: !useArtworkColors
                            ? theme.text
                            : theme.backgroundElement,
                        },
                        pressed && styles.generateButtonDisabled,
                      ]}>
                      <ThemedText
                        type="smallBold"
                        style={{ color: !useArtworkColors ? theme.background : theme.text }}>
                        No Color
                      </ThemedText>
                    </Pressable>

                    <Pressable
                      onPress={() => setUseArtworkColors(true)}
                      style={({ pressed }) => [
                        styles.colorToggleButton,
                        {
                          backgroundColor: useArtworkColors
                            ? theme.text
                            : theme.backgroundElement,
                        },
                        pressed && styles.generateButtonDisabled,
                      ]}>
                      <ThemedText
                        type="smallBold"
                        style={{ color: useArtworkColors ? theme.background : theme.text }}>
                        Color
                      </ThemedText>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              <View style={styles.albumsList}>
                {albumRows.map((row, rowIndex) => (
                  <View key={`row-${rowIndex}`} style={styles.albumRow}>
                    {row.map((album, colIndex) => {
                      const index = rowIndex * columns + colIndex;
                      return (
                        <View
                          key={`${album.title}-${album.mainArtist}-${index}`}
                          style={styles.albumCell}>
                          <AlbumCard
                            ref={(instance) => {
                              cardRefs.current[index] = instance;
                            }}
                            album={album}
                            index={index}
                            isLoadingCover={status === 'fetching_covers'}
                            useArtworkColors={useArtworkColors}
                          />
                        </View>
                      );
                    })}
                    {Array.from({ length: columns - row.length }, (_, emptyIndex) => (
                      <View key={`empty-${rowIndex}-${emptyIndex}`} style={styles.albumCell} />
                    ))}
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <View style={[styles.emptyState, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="default" themeColor="textSecondary" style={styles.emptyStateText}>
                Tap Generate to pick a random topic and load {settings.albumCount} Apple Music album{' '}
                {settings.albumCount === 1 ? 'cover' : 'covers'}.
              </ThemedText>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.five,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.one,
  },
  generateButton: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  generateButtonDisabled: {
    opacity: 0.7,
  },
  buttonLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  generateButtonText: {
    fontWeight: '700',
  },
  metaStatusBlock: {
    gap: 2,
    paddingHorizontal: Spacing.one,
  },
  notFoundWarning: {
    color: '#e5484d',
    fontSize: 13,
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
  errorTitle: {
    color: '#e5484d',
  },
  resultSection: {
    gap: Spacing.three,
  },
  topicCard: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  topicTitle: {
    fontSize: 24,
    lineHeight: 30,
  },
  copyJsonButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two + 2,
    paddingHorizontal: Spacing.three,
  },
  saveAllRow: {
    gap: Spacing.one,
  },
  saveAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  saveAllHint: {
    textAlign: 'center',
  },
  colorToggleRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  colorToggleButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.two + 2,
    borderRadius: Spacing.three,
  },
  albumsList: {
    gap: Spacing.four,
  },
  albumRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  albumCell: {
    flex: 1,
    minWidth: 0,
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
});
