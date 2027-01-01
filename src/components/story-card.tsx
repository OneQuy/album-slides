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

import { Spacing } from '@/constants/theme';
import { useSettings } from '@/context/settings-context';
import { useTheme } from '@/hooks/use-theme';
import { DEFAULT_SETTINGS, parseCardAspectRatio, resolveHexColor } from '@/types/settings';
import type { StoryCardResult, StoryContentKind } from '@/types/story';
import { saveViewAsJpg } from '@/utils/save-card-image';

export interface StoryCardHandle {
  saveAsJpg: () => Promise<void>;
}

interface StoryCardProps {
  result: StoryCardResult;
  isLoadingArtwork: boolean;
  useArtworkColors?: boolean;
  contentOverride?: string;
  slideIndex?: number;
  totalSlides?: number;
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

function buildStoryFilename(
  kind: StoryContentKind,
  title: string,
  artist: string,
  slideIndex = 0,
  totalSlides = 1
): string {
  const slug = `${title}-${artist}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);

  if (totalSlides >= 2) {
    const prefix = String(slideIndex + 1).padStart(2, '0');
    return `${prefix}-${kind}-${slug || 'story'}.jpg`;
  }

  return `${kind}-${slug || 'story'}.jpg`;
}

function computeBodyFontSize(
  content: string,
  contentWidth: number,
  contentHeight: number,
  scale: number
): { fontSize: number; lineHeight: number } {
  const trimmed = content.trim();
  const minFont = Math.max(10, Math.round(10 * scale));
  const maxFont = Math.round(23 * scale);

  if (!trimmed) {
    const fontSize = Math.round(16 * scale);
    return { fontSize, lineHeight: Math.round(fontSize * 1.42) };
  }

  const newlineCount = Math.max(0, trimmed.split('\n').length - 1);
  const effectiveChars = Math.max(1, trimmed.length + newlineCount * 28);
  const availableArea = Math.max(1, contentWidth * contentHeight);
  const areaEstimate = Math.sqrt((availableArea * 0.78) / (effectiveChars * 0.74));

  const fontSize = Math.max(minFont, Math.min(maxFont, Math.round(areaEstimate)));
  const lineHeight = Math.round(fontSize * 1.42);
  return { fontSize, lineHeight };
}

export const StoryCard = forwardRef<StoryCardHandle, StoryCardProps>(function StoryCard(
  {
    result,
    isLoadingArtwork,
    useArtworkColors = false,
    contentOverride,
    slideIndex = 0,
    totalSlides = 1,
  },
  ref
) {
  const theme = useTheme();
  const { settings } = useSettings();
  const cardRef = useRef<ComponentRef<typeof View> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [cardSize, setCardSize] = useState<{ width: number; height: number } | null>(null);

  const { entity, contentKind } = result;
  const content = contentOverride ?? result.content;
  const showPageIndicator = totalSlides >= 2;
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

  const displayTitle = entity.appleMusicTitle ?? entity.title;
  const displayArtist = entity.appleMusicArtist ?? entity.artist;
  const typeLabel = entity.type === 'song' ? 'Song' : 'Album';
  const metaLine = [
    typeLabel,
    entity.appleMusicReleaseYear ? String(entity.appleMusicReleaseYear) : null,
    entity.genre?.trim() || null,
  ]
    .filter(Boolean)
    .join(' · ');
  const kindLabel =
    contentKind === 'fact'
      ? 'Fact'
      : contentKind === 'story'
        ? 'Story'
        : contentKind === 'meaning'
          ? 'Meaning'
          : 'Custom';

  const hasArtworkPalette = useArtworkColors && Boolean(entity.bgColor);
  const lightBg = hasArtworkPalette && isLightHexColor(entity.bgColor);

  const cardBgColor = hasArtworkPalette ? entity.bgColor! : '#161617';
  const titleColor = hasArtworkPalette ? (entity.textColor1 ?? '#FFFFFF') : '#FFFFFF';
  const bodyTextColor = hasArtworkPalette ? (entity.textColor1 ?? '#F5F5F7') : '#F5F5F7';
  const artistColor = hasArtworkPalette
    ? (entity.textColor2 ?? entity.textColor1 ?? '#EBEBF0')
    : '#EBEBF0';
  const metaColor = hasArtworkPalette
    ? (entity.textColor3 ?? entity.textColor2 ?? '#98989D')
    : '#98989D';
  const dividerColor = hasArtworkPalette
    ? lightBg
      ? 'rgba(0, 0, 0, 0.12)'
      : 'rgba(255, 255, 255, 0.14)'
    : 'rgba(255, 255, 255, 0.12)';
  const indicatorBgColor = hasArtworkPalette
    ? lightBg
      ? 'rgba(0, 0, 0, 0.08)'
      : 'rgba(255, 255, 255, 0.12)'
    : 'rgba(255, 255, 255, 0.1)';
  const coverBorderColor = dividerColor;

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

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
      const filename = buildStoryFilename(
        contentKind,
        displayTitle,
        displayArtist,
        slideIndex,
        totalSlides
      );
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
  }, [cardBgColor, contentKind, displayArtist, displayTitle, saveState, slideIndex, totalSlides]);

  useImperativeHandle(
    ref,
    () => ({
      saveAsJpg: handleSaveAsJpg,
    }),
    [handleSaveAsJpg]
  );

  const handleOpenAppleMusic = () => {
    if (entity.appleMusicUrl) {
      Linking.openURL(entity.appleMusicUrl).catch(() => {});
    }
  };

  const cardWidth = cardSize?.width ?? 360;
  const cardHeight = cardSize?.height ?? cardWidth / aspectRatio;
  const bannerScale = Math.max(0.38, cardWidth / 360);
  const bannerBaseFontSize = settings.bannerFontSize || DEFAULT_SETTINGS.bannerFontSize;
  const bannerFontSize = Math.max(7, Math.round(bannerBaseFontSize * bannerScale));
  const bannerLineHeight = Math.round(bannerFontSize * (4 / 3));
  const bannerPadY = Math.max(2, Math.round(bannerFontSize * 0.5));
  const bannerHeight = bannerLineHeight + bannerPadY * 2;

  const bodyHeight = Math.max(120, cardHeight - bannerHeight);
  const scale = Math.max(0.38, Math.min(cardWidth / 360, bodyHeight / 430));

  const padX = Math.round(cardWidth * 0.07);
  const padY = Math.round(bodyHeight * 0.055);
  const coverSize = Math.round(Math.min(cardWidth * 0.22, bodyHeight * 0.19));
  const coverRadius = Math.round(coverSize * 0.12);
  const headerGap = Math.round(14 * scale);
  const dividerMargin = Math.round(bodyHeight * 0.035);

  const titleFontSize = Math.round(19 * scale);
  const titleLineHeight = Math.round(23 * scale);
  const artistFontSize = Math.round(15 * scale);
  const artistLineHeight = Math.round(19 * scale);
  const metaFontSize = Math.max(10, Math.round(12 * scale));
  const metaLineHeight = Math.max(13, Math.round(16 * scale));

  const indicatorPadY = Math.max(2, Math.round(4 * scale));
  const indicatorMarginTop = Math.round(10 * scale);
  const indicatorReservedHeight = showPageIndicator
    ? metaLineHeight + indicatorPadY * 2 + indicatorMarginTop
    : 0;

  const contentWidth = Math.max(100, cardWidth - padX * 2);
  const contentHeight = Math.max(
    80,
    bodyHeight - padY * 2 - coverSize - dividerMargin * 2 - 2 - indicatorReservedHeight
  );
  const { fontSize: bodyFontSize, lineHeight: bodyLineHeight } = computeBodyFontSize(
    content,
    contentWidth,
    contentHeight,
    scale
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
          {/* Compact Top Entity Header */}
          <Pressable
            onPress={handleOpenAppleMusic}
            disabled={!entity.appleMusicUrl}
            style={[styles.entityHeader, { gap: headerGap }]}>
            <View
              style={[
                styles.coverShadow,
                {
                  width: coverSize,
                  height: coverSize,
                  borderRadius: coverRadius,
                  borderColor: coverBorderColor,
                  backgroundColor: entity.bgColor ?? '#262629',
                },
              ]}>
              {entity.artworkUrl ? (
                <Image
                  source={{ uri: entity.artworkUrl }}
                  style={[styles.coverImage, { borderRadius: coverRadius }]}
                  contentFit="cover"
                  transition={250}
                />
              ) : (
                <View style={styles.placeholder}>
                  {isLoadingArtwork ? (
                    <ActivityIndicator color={metaColor} size="small" />
                  ) : (
                    <Ionicons
                      name="musical-notes-outline"
                      size={Math.round(coverSize * 0.42)}
                      color={metaColor}
                    />
                  )}
                </View>
              )}
            </View>

            <View style={[styles.entityTextCol, { gap: Math.max(2, Math.round(2 * scale)) }]}>
              <Text
                style={[
                  styles.title,
                  { color: titleColor, fontSize: titleFontSize, lineHeight: titleLineHeight },
                ]}
                numberOfLines={2}>
                {displayTitle}
              </Text>
              {displayArtist ? (
                <Text
                  style={[
                    styles.artist,
                    { color: artistColor, fontSize: artistFontSize, lineHeight: artistLineHeight },
                  ]}
                  numberOfLines={1}>
                  {displayArtist}
                </Text>
              ) : null}
              <Text
                style={[
                  styles.metaText,
                  { color: metaColor, fontSize: metaFontSize, lineHeight: metaLineHeight },
                ]}
                numberOfLines={1}>
                {metaLine}
              </Text>
            </View>
          </Pressable>

          {/* Subtle Divider */}
          <View
            style={[
              styles.divider,
              {
                backgroundColor: dividerColor,
                marginVertical: dividerMargin,
              },
            ]}
          />

          {/* Main Story Content */}
          <View style={styles.contentArea}>
            <Text
              style={[
                styles.contentText,
                {
                  color: bodyTextColor,
                  fontSize: bodyFontSize,
                  lineHeight: bodyLineHeight,
                },
              ]}>
              {content}
            </Text>
          </View>

          {/* In-Card Page Indicator (multi-slide only) */}
          {showPageIndicator ? (
            <View style={[styles.pageIndicatorRow, { marginTop: indicatorMarginTop }]}>
              <View
                style={[
                  styles.pageIndicatorPill,
                  {
                    backgroundColor: indicatorBgColor,
                    paddingHorizontal: Math.max(8, Math.round(10 * scale)),
                    paddingVertical: indicatorPadY,
                    borderRadius: Math.max(8, Math.round(12 * scale)),
                  },
                ]}>
                <Text
                  style={[
                    styles.pageIndicatorText,
                    {
                      color: artistColor,
                      fontSize: metaFontSize,
                      lineHeight: metaLineHeight,
                    },
                  ]}>
                  {slideIndex + 1}/{totalSlides}
                </Text>
              </View>
            </View>
          ) : null}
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
        <Text style={[styles.cardMeta, { color: theme.textSecondary }]}>
          {showPageIndicator
            ? `${kindLabel} · ${slideIndex + 1}/${totalSlides} · ${settings.cardAspectRatio}`
            : `${kindLabel} · ${settings.cardAspectRatio}`}
        </Text>

        <Pressable
          onPress={() => {
            handleSaveAsJpg().catch(() => {});
          }}
          disabled={isLoadingArtwork || saveState === 'saving'}
          style={({ pressed }) => [
            styles.saveButton,
            { backgroundColor: theme.backgroundElement },
            (pressed || isLoadingArtwork || saveState === 'saving') && styles.pressed,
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
  },
  entityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  coverShadow: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entityTextCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  title: {
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  artist: {
    fontWeight: '500',
    letterSpacing: -0.15,
  },
  metaText: {
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  contentArea: {
    flex: 1,
    justifyContent: 'center',
    width: '100%',
  },
  contentText: {
    fontWeight: '400',
    letterSpacing: -0.15,
    textAlign: 'left',
  },
  pageIndicatorRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  pageIndicatorPill: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageIndicatorText: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.3,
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
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.one,
  },
  cardMeta: {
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
