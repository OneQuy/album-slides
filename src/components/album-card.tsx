import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import {
  LosslessIcon,
  PlayIcon,
  PlusIcon,
  ShuffleIcon,
} from '@/components/album-card-icons';

import { Spacing } from '@/constants/theme';
import { useSettings } from '@/context/settings-context';
import { useTheme } from '@/hooks/use-theme';
import type { ResolvedAlbum } from '@/types/album-slides';
import { DEFAULT_SETTINGS, parseCardAspectRatio, resolveHexColor } from '@/types/settings';
import { buildCardFilename, saveViewAsJpg } from '@/utils/save-card-image';

export interface AlbumCardHandle {
  saveAsJpg: () => Promise<void>;
}

interface AlbumCardProps {
  album: ResolvedAlbum;
  index: number;
  isLoadingCover: boolean;
  useArtworkColors?: boolean;
}

function isLightHexColor(hex?: string): boolean {
  if (!hex) return false;
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return false;
  const r = Number.parseInt(cleaned.slice(0, 2), 16);
  const g = Number.parseInt(cleaned.slice(2, 4), 16);
  const b = Number.parseInt(cleaned.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6;
}

export const AlbumCard = forwardRef<AlbumCardHandle, AlbumCardProps>(function AlbumCard(
  { album, index, isLoadingCover, useArtworkColors = false },
  ref
) {
  const theme = useTheme();
  const { settings } = useSettings();
  const cardRef = useRef<ComponentRef<typeof View> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [cardSize, setCardSize] = useState<{ width: number; height: number } | null>(null);
  const [isTwoLineTitle, setIsTwoLineTitle] = useState(false);

  const aspectRatio = parseCardAspectRatio(settings.cardAspectRatio);

  const bannerBrandText = settings.bannerBrandText.trim();
  const bannerSloganText = settings.bannerSloganText.trim();
  const bannerBgColor = resolveHexColor(settings.bannerBgColor, DEFAULT_SETTINGS.bannerBgColor);
  const bannerBrandColor = resolveHexColor(
    settings.bannerBrandColor,
    DEFAULT_SETTINGS.bannerBrandColor
  );
  const bannerSloganColor = resolveHexColor(
    settings.bannerSloganColor,
    DEFAULT_SETTINGS.bannerSloganColor
  );

  const displayTitle = album.appleMusicTitle ?? album.title;
  const displayArtist = album.appleMusicArtist ?? album.mainArtist;
  const displayYear = album.appleMusicReleaseYear ?? album.releaseYear;
  const displayGenre = album.genre;
  const showLossless = album.isLossless !== false;

  const hasArtworkPalette = useArtworkColors && Boolean(album.bgColor);
  const lightBg = hasArtworkPalette && isLightHexColor(album.bgColor);

  const cardBgColor = hasArtworkPalette ? album.bgColor! : '#161617';
  const titleColor = hasArtworkPalette ? (album.textColor1 ?? '#FFFFFF') : '#FFFFFF';
  const artistColor = hasArtworkPalette
    ? (album.textColor2 ?? album.textColor1 ?? '#EBEBF0')
    : '#EBEBF0';
  const metaColor = hasArtworkPalette
    ? (album.textColor3 ?? album.textColor2 ?? '#98989D')
    : '#98989D';
  const playBgColor = hasArtworkPalette ? (album.textColor1 ?? '#FFFFFF') : '#FFFFFF';
  const playFgColor = hasArtworkPalette ? (album.bgColor ?? '#000000') : '#000000';
  const circleBgColor = hasArtworkPalette
    ? lightBg
      ? 'rgba(0, 0, 0, 0.1)'
      : 'rgba(255, 255, 255, 0.14)'
    : '#262629';
  const circleIconColor = hasArtworkPalette ? (album.textColor1 ?? '#FFFFFF') : '#FFFFFF';
  const coverBorderColor = hasArtworkPalette
    ? lightBg
      ? 'rgba(0, 0, 0, 0.12)'
      : 'rgba(255, 255, 255, 0.14)'
    : 'rgba(255, 255, 255, 0.12)';

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setIsTwoLineTitle(false);
  }, [displayTitle, aspectRatio, cardSize?.width]);

  const handleCardLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setCardSize((prev) =>
        prev && Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1
          ? prev
          : { width, height }
      );
    }
  }, []);

  const handleSaveAsJpg = useCallback(async () => {
    if (saveState === 'saving') return;

    setSaveState('saving');
    setSaveError(null);

    try {
      const filename = buildCardFilename(index, displayTitle, displayArtist);
      await saveViewAsJpg(cardRef, filename, cardBgColor);
      setSaveState('saved');

      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = setTimeout(() => {
        setSaveState('idle');
      }, 2200);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save image.';
      setSaveError(message);
      setSaveState('error');
      throw err;
    }
  }, [cardBgColor, displayArtist, displayTitle, index, saveState]);

  useImperativeHandle(
    ref,
    () => ({
      saveAsJpg: handleSaveAsJpg,
    }),
    [handleSaveAsJpg]
  );

  const handleOpenAppleMusic = () => {
    if (album.appleMusicUrl) {
      Linking.openURL(album.appleMusicUrl).catch(() => { });
    }
  };

  // Compute responsive inner dimensions from actual rendered card width & height.
  // No upper cap on scale so desktop/web cards keep identical proportions to mobile.
  const cardWidth = cardSize?.width ?? 360;
  const cardHeight = cardSize?.height ?? cardWidth / aspectRatio;
  const bannerScale = Math.max(0.38, cardWidth / 360);
  const bannerBaseFontSize = settings.bannerFontSize || DEFAULT_SETTINGS.bannerFontSize;
  const bannerFontSize = Math.max(7, Math.round(bannerBaseFontSize * bannerScale));
  const bannerLineHeight = Math.round(bannerFontSize * (4 / 3));
  const bannerPadY = Math.max(4, Math.round(bannerFontSize * 0.5));
  const bannerHeight = bannerLineHeight + bannerPadY * 2;

  const bodyHeight = Math.max(120, cardHeight - bannerHeight);
  const scale = Math.max(0.38, Math.min(cardWidth / 360, bodyHeight / 430));

  const titleFontSize = Math.round(24 * scale);
  const titleLineHeight = Math.round(29 * scale);
  const artistFontSize = Math.round(20 * scale);
  const artistLineHeight = Math.round(25 * scale);
  const metaFontSize = Math.max(10, Math.round(13 * scale));
  const metaLineHeight = Math.max(14, Math.round(18 * scale));

  // Keep 1-line layout unchanged; when title wraps to 2 lines, reclaim vertical space
  // from artwork height and vertical margins so bottom controls never clip outside the card.
  const baseCoverSize = Math.round(Math.min(cardWidth * 0.7, bodyHeight * 0.55));
  const coverSize = isTwoLineTitle
    ? Math.max(Math.round(bodyHeight * 0.36), baseCoverSize - Math.round(titleLineHeight * 0.85))
    : baseCoverSize;
  const coverRadius = Math.round(coverSize * 0.065);
  const padX = Math.round(cardWidth * 0.06);
  const padY = Math.round(bodyHeight * (isTwoLineTitle ? 0.032 : 0.045));

  const buttonSize = Math.round(50 * scale);
  const playPillMinWidth = Math.round(166 * scale);
  const playPillPadX = Math.round(30 * scale);
  const playFontSize = Math.round(17 * scale);
  const shuffleIconSize = Math.round(22 * scale);
  const playIconSize = Math.round(18 * scale);
  const addIconSize = Math.round(26 * scale);
  const waveIconSize = Math.max(12, Math.round(15 * scale));

  const infoMarginTop = Math.round((isTwoLineTitle ? 13 : 18) * scale);
  const controlsMarginTop = Math.round((isTwoLineTitle ? 13 : 18) * scale);
  const controlsGap = Math.round(14 * scale);
  const metaGap = Math.round(6 * scale);
  const playGap = Math.round(8 * scale);

  const handleTitleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const measuredHeight = event.nativeEvent.layout.height;
      const wrapsToMultipleLines = measuredHeight > titleLineHeight * 1.4;
      setIsTwoLineTitle((prev) => (prev === wrapsToMultipleLines ? prev : wrapsToMultipleLines));
    },
    [titleLineHeight]
  );

  return (
    <View style={styles.wrapper}>
      {/* Captured Card Area */}
      <View
        ref={cardRef}
        collapsable={false}
        onLayout={handleCardLayout}
        style={[
          styles.card,
          {
            aspectRatio,
            backgroundColor: cardBgColor,
          },
        ]}>
        <View
          style={[
            styles.cardBody,
            {
              paddingHorizontal: padX,
              paddingVertical: padY,
            },
          ]}>
          {/* Centered Square Artwork */}
          <View
            style={[
              styles.coverShadow,
              {
                width: coverSize,
                height: coverSize,
                borderRadius: coverRadius,
                borderColor: coverBorderColor,
                backgroundColor: album.bgColor ?? '#262629',
              },
            ]}>
            {album.artworkUrl ? (
              <Image
                source={{ uri: album.artworkUrl }}
                style={[styles.coverImage, { borderRadius: coverRadius }]}
                contentFit="cover"
                transition={250}
              />
            ) : (
              <View style={styles.placeholder}>
                {isLoadingCover ? (
                  <ActivityIndicator color={metaColor} />
                ) : (
                  <Text style={[styles.placeholderText, { color: metaColor }]}>
                    {album.error ?? 'No cover found'}
                  </Text>
                )}
              </View>
            )}
          </View>

          {/* Album Info */}
          <View style={[styles.infoBlock, { marginTop: infoMarginTop, gap: Math.round(3 * scale) }]}>
            <Text
              onLayout={handleTitleLayout}
              style={[
                styles.title,
                { color: titleColor, fontSize: titleFontSize, lineHeight: titleLineHeight },
              ]}
              numberOfLines={2}>
              {displayTitle}
            </Text>
            <Text
              style={[
                styles.artist,
                { color: artistColor, fontSize: artistFontSize, lineHeight: artistLineHeight },
              ]}
              numberOfLines={1}>
              {displayArtist}
            </Text>

            <View style={[styles.metaRow, { marginTop: Math.round(3 * scale), gap: metaGap }]}>
              {displayGenre ? (
                <>
                  <Text
                    style={[
                      styles.metaText,
                      { color: metaColor, fontSize: metaFontSize, lineHeight: metaLineHeight },
                    ]}>
                    {displayGenre}
                  </Text>
                  <Text
                    style={[
                      styles.metaDot,
                      { color: metaColor, fontSize: metaFontSize, lineHeight: metaLineHeight },
                    ]}>
                    ·
                  </Text>
                </>
              ) : null}

              <Text
                style={[
                  styles.metaText,
                  { color: metaColor, fontSize: metaFontSize, lineHeight: metaLineHeight },
                ]}>
                {displayYear}
              </Text>

              {showLossless ? (
                <>
                  <Text
                    style={[
                      styles.metaDot,
                      { color: metaColor, fontSize: metaFontSize, lineHeight: metaLineHeight },
                    ]}>
                    ·
                  </Text>
                  <View style={styles.losslessBadge}>
                    <LosslessIcon size={waveIconSize} color={metaColor} />
                    <Text
                      style={[
                        styles.metaText,
                        { color: metaColor, fontSize: metaFontSize, lineHeight: metaLineHeight },
                      ]}>
                      Lossless
                    </Text>
                  </View>
                </>
              ) : null}
            </View>
          </View>

          {/* Controls Row */}
          <View
            style={[
              styles.controlsRow,
              { marginTop: controlsMarginTop, gap: controlsGap },
            ]}>
            <Pressable
              onPress={handleOpenAppleMusic}
              style={({ pressed }) => [
                styles.iconCircle,
                {
                  width: buttonSize,
                  height: buttonSize,
                  borderRadius: buttonSize / 2,
                  backgroundColor: circleBgColor,
                },
                pressed && styles.pressed,
              ]}
              accessibilityLabel="Shuffle album">
              <ShuffleIcon size={shuffleIconSize} color={circleIconColor} />
            </Pressable>

            <Pressable
              onPress={handleOpenAppleMusic}
              style={({ pressed }) => [
                styles.playPill,
                {
                  height: buttonSize,
                  minWidth: playPillMinWidth,
                  paddingHorizontal: playPillPadX,
                  borderRadius: buttonSize / 2,
                  backgroundColor: playBgColor,
                  gap: playGap,
                },
                pressed && styles.pressed,
              ]}
              accessibilityLabel={`Play ${displayTitle}`}>
              <PlayIcon size={playIconSize} color={playFgColor} />
              <Text style={[styles.playText, { color: playFgColor, fontSize: playFontSize }]}>
                Play
              </Text>
            </Pressable>

            <Pressable
              onPress={handleOpenAppleMusic}
              style={({ pressed }) => [
                styles.iconCircle,
                {
                  width: buttonSize,
                  height: buttonSize,
                  borderRadius: buttonSize / 2,
                  backgroundColor: circleBgColor,
                },
                pressed && styles.pressed,
              ]}
              accessibilityLabel={`Add ${displayTitle}`}>
              <PlusIcon size={addIconSize} color={circleIconColor} />
            </Pressable>
          </View>
        </View>

        {/* Bottom Promo Banner */}
        <View
          style={[
            styles.promoBanner,
            {
              backgroundColor: bannerBgColor,
              paddingVertical: bannerPadY,
              paddingHorizontal: padX,
            },
          ]}>
          <Text
            style={[
              styles.promoText,
              {
                color: bannerSloganColor,
                fontSize: bannerFontSize,
                lineHeight: bannerLineHeight,
              },
            ]}
            numberOfLines={1}>
            {bannerBrandText ? (
              <Text style={[styles.promoBrand, { color: bannerBrandColor }]}>
                {bannerBrandText}
              </Text>
            ) : null}
            {bannerBrandText && bannerSloganText ? ' — ' : ''}
            {bannerSloganText}
          </Text>
        </View>
      </View>

      {/* Action Bar (excluded from screenshot) */}
      <View style={styles.footerRow}>
        <Text style={[styles.slideIndex, { color: theme.textSecondary }]}>
          Slide {String(index + 1).padStart(2, '0')} · {settings.cardAspectRatio}
        </Text>

        <Pressable
          onPress={() => {
            handleSaveAsJpg().catch(() => { });
          }}
          disabled={isLoadingCover || saveState === 'saving'}
          style={({ pressed }) => [
            styles.saveButton,
            { backgroundColor: theme.backgroundElement },
            (pressed || isLoadingCover || saveState === 'saving') && styles.pressed,
          ]}>
          {saveState === 'saving' ? (
            <ActivityIndicator size="small" color={theme.text} />
          ) : saveState === 'saved' ? (
            <Ionicons name="checkmark-circle" size={16} color="#30a46c" />
          ) : (
            <Ionicons name="download-outline" size={16} color={theme.text} />
          )}
          <Text
            style={[
              styles.saveButtonText,
              { color: saveState === 'saved' ? '#30a46c' : theme.text },
            ]}>
            {saveState === 'saving'
              ? 'Saving...'
              : saveState === 'saved'
                ? 'Saved JPG'
                : 'Save JPG'}
          </Text>
        </Pressable>
      </View>

      {saveError ? <Text style={styles.saveErrorText}>{saveError}</Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.two,
  },
  card: {
    width: '100%',
    backgroundColor: '#161617',
    borderRadius: 0,
    overflow: 'hidden',
  },
  cardBody: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoBanner: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoText: {
    fontWeight: '400',
    textAlign: 'center',
    letterSpacing: -0.1,
  },
  promoBrand: {
    fontWeight: '600',
  },
  coverShadow: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 10,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
  },
  placeholderText: {
    color: '#98989D',
    fontSize: 13,
    textAlign: 'center',
  },
  infoBlock: {
    alignItems: 'center',
    width: '100%',
  },
  title: {
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  artist: {
    color: '#EBEBF0',
    fontWeight: '400',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  metaText: {
    color: '#98989D',
    fontWeight: '500',
  },
  metaDot: {
    color: '#98989D',
    fontWeight: '700',
  },
  losslessBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    backgroundColor: '#262629',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPill: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  playText: {
    color: '#000000',
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.one,
  },
  slideIndex: {
    fontSize: 13,
    fontWeight: '600',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.four,
  },
  saveButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  saveErrorText: {
    color: '#e5484d',
    fontSize: 12,
    paddingHorizontal: Spacing.one,
  },
  pressed: {
    opacity: 0.72,
  },
});
