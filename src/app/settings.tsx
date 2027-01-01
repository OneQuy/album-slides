import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { useSettings } from '@/context/settings-context';
import { useJsonBinSync } from '@/hooks/use-jsonbin-sync';
import { useTheme } from '@/hooks/use-theme';
import {
  ALBUM_COUNT_PRESETS,
  ARTWORK_SIZE_PRESETS,
  BANNER_COLOR_PRESETS,
  BANNER_FONT_SIZE_PRESETS,
  CARD_RATIO_PRESETS,
  DEFAULT_SETTINGS,
  DEFAULT_STORY_WORD_COUNT,
  DEFAULT_STORY_WORD_COUNT_PRESETS,
  DEFAULT_TOPIC_PROMPT,
  HEX_COLOR_REGEX,
  MAX_ALBUM_COUNT,
  MAX_BANNER_FONT_SIZE,
  MAX_STORY_WORD_COUNT,
  MIN_ALBUM_COUNT,
  MIN_BANNER_FONT_SIZE,
  MIN_STORY_WORD_COUNT,
  MOBILE_COLUMNS_PRESETS,
  resolveHexColor,
  STOREFRONT_PRESETS,
  TEMPERATURE_PRESETS,
  WEB_COLUMNS_PRESETS,
} from '@/types/settings';
import packageJson from '../../package.json';

const appVersion = packageJson.version;

export default function SettingsScreen() {
  const theme = useTheme();
  const { settings, updateSettings, resetSettings } = useSettings();
  const sync = useJsonBinSync();
  const isSyncing = sync.status !== 'idle';
  const [newWordCountInput, setNewWordCountInput] = useState('');

  const inputStyle = [
    styles.input,
    {
      backgroundColor: theme.background,
      color: theme.text,
      borderColor: theme.backgroundSelected,
    },
  ];

  const decrementCount = () => {
    if (settings.albumCount > MIN_ALBUM_COUNT) {
      updateSettings({ albumCount: settings.albumCount - 1 });
    }
  };

  const incrementCount = () => {
    if (settings.albumCount < MAX_ALBUM_COUNT) {
      updateSettings({ albumCount: settings.albumCount + 1 });
    }
  };

  const setBannerFontSize = (size: number) => {
    updateSettings({
      bannerFontSize: Math.min(MAX_BANNER_FONT_SIZE, Math.max(MIN_BANNER_FONT_SIZE, size)),
    });
  };

  const handleAddWordCountPreset = () => {
    const parsed = Number.parseInt(newWordCountInput.trim(), 10);
    if (
      !Number.isFinite(parsed) ||
      parsed < MIN_STORY_WORD_COUNT ||
      parsed > MAX_STORY_WORD_COUNT
    ) {
      return;
    }
    updateSettings({
      storyWordCountPresets: [...settings.storyWordCountPresets, parsed],
    });
    setNewWordCountInput('');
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
              <View style={styles.headerTitleRow}>
                <ThemedText type="subtitle">Settings</ThemedText>
                <View
                  style={[
                    styles.versionBadge,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.backgroundSelected,
                    },
                  ]}>
                  <ThemedText type="code" themeColor="textSecondary">
                    v{appVersion}
                  </ThemedText>
                </View>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                Configure AI generation and Apple Music options. Changes save automatically.
              </ThemedText>
            </View>

            {/* Number of Albums */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Number of Albums</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {MIN_ALBUM_COUNT}–{MAX_ALBUM_COUNT}
                </ThemedText>
              </View>

              <View style={styles.stepperRow}>
                <Pressable
                  onPress={decrementCount}
                  disabled={settings.albumCount <= MIN_ALBUM_COUNT}
                  style={({ pressed }) => [
                    styles.stepperButton,
                    { backgroundColor: theme.backgroundSelected },
                    (pressed || settings.albumCount <= MIN_ALBUM_COUNT) && styles.dimmed,
                  ]}>
                  <ThemedText type="default" style={styles.stepperButtonText}>
                    −
                  </ThemedText>
                </Pressable>

                <ThemedText type="subtitle" style={styles.stepperValue}>
                  {settings.albumCount}
                </ThemedText>

                <Pressable
                  onPress={incrementCount}
                  disabled={settings.albumCount >= MAX_ALBUM_COUNT}
                  style={({ pressed }) => [
                    styles.stepperButton,
                    { backgroundColor: theme.backgroundSelected },
                    (pressed || settings.albumCount >= MAX_ALBUM_COUNT) && styles.dimmed,
                  ]}>
                  <ThemedText type="default" style={styles.stepperButtonText}>
                    +
                  </ThemedText>
                </Pressable>
              </View>

              <View style={styles.chipsRow}>
                {ALBUM_COUNT_PRESETS.map((count) => {
                  const selected = settings.albumCount === count;
                  return (
                    <Pressable
                      key={count}
                      onPress={() => updateSettings({ albumCount: count })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {count} albums
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* AI Model */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">AI Model (OpenRouter)</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Enter any OpenRouter model ID or pick a preset below.
              </ThemedText>
              <TextInput
                value={settings.openRouterModel}
                onChangeText={(text) => updateSettings({ openRouterModel: text })}
                placeholder="openai/gpt-4o-mini"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                style={inputStyle}
              />
              <View style={styles.chipsRow}>
                {settings.modelPresets.map((model) => {
                  const selected = settings.openRouterModel.trim() === model;
                  const textColor = selected ? theme.background : theme.text;
                  return (
                    <View
                      key={model}
                      style={[
                        styles.chip,
                        styles.modelChip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <Pressable
                        onPress={() => updateSettings({ openRouterModel: model })}
                        style={styles.modelChipLabel}>
                        <ThemedText type="code" style={{ color: textColor }}>
                          {model}
                        </ThemedText>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          updateSettings({
                            modelPresets: settings.modelPresets.filter((item) => item !== model),
                          })
                        }
                        hitSlop={8}
                        accessibilityLabel={`Remove model ${model}`}
                        style={({ pressed }) => [styles.modelChipRemove, pressed && styles.dimmed]}>
                        <Ionicons name="close" size={14} color={textColor} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
              {settings.openRouterModel.trim() &&
              !settings.modelPresets.includes(settings.openRouterModel.trim()) ? (
                <Pressable
                  onPress={() =>
                    updateSettings({
                      modelPresets: [...settings.modelPresets, settings.openRouterModel.trim()],
                    })
                  }
                  style={({ pressed }) => pressed && styles.dimmed}>
                  <ThemedText type="linkPrimary">
                    + Add &quot;{settings.openRouterModel.trim()}&quot; to list
                  </ThemedText>
                </Pressable>
              ) : null}
            </View>

            {/* Temperature */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Creativity (Temperature)</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.temperature}
                </ThemedText>
              </View>
              <View style={styles.chipsRow}>
                {TEMPERATURE_PRESETS.map((preset) => {
                  const selected = settings.temperature === preset.value;
                  return (
                    <Pressable
                      key={preset.value}
                      onPress={() => updateSettings({ temperature: preset.value })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {preset.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Topic Prompt */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Topic Prompt</ThemedText>
                <Pressable
                  onPress={() => updateSettings({ topicPrompt: DEFAULT_TOPIC_PROMPT })}
                  style={({ pressed }) => pressed && styles.dimmed}>
                  <ThemedText type="linkPrimary">Reset Prompt</ThemedText>
                </Pressable>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                Use <ThemedText type="code">{'{{albumCount}}'}</ThemedText> to automatically insert
                your configured album count.
              </ThemedText>
              <TextInput
                value={settings.topicPrompt}
                onChangeText={(text) => updateSettings({ topicPrompt: text })}
                multiline
                textAlignVertical="top"
                placeholder="Enter system prompt..."
                placeholderTextColor={theme.textSecondary}
                style={[inputStyle, styles.promptInput]}
              />
            </View>

            {/* Story Word Counts */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Story Word Counts</ThemedText>
                <Pressable
                  onPress={() =>
                    updateSettings({
                      storyWordCountPresets: DEFAULT_STORY_WORD_COUNT_PRESETS,
                      storyWordCount: DEFAULT_STORY_WORD_COUNT,
                    })
                  }
                  style={({ pressed }) => pressed && styles.dimmed}>
                  <ThemedText type="linkPrimary">Reset</ThemedText>
                </Pressable>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                Word count toggle options on the Story screen (Fact, Story, Meaning, Random). Tap a
                preset to select the default.
              </ThemedText>
              <View style={styles.chipsRow}>
                {settings.storyWordCountPresets.map((count) => {
                  const selected = settings.storyWordCount === count;
                  const textColor = selected ? theme.background : theme.text;
                  return (
                    <View
                      key={`wc-${count}`}
                      style={[
                        styles.chip,
                        styles.modelChip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <Pressable
                        onPress={() => updateSettings({ storyWordCount: count })}
                        style={styles.modelChipLabel}>
                        <ThemedText type="small" style={{ color: textColor }}>
                          {count}
                        </ThemedText>
                      </Pressable>
                      {settings.storyWordCountPresets.length > 1 ? (
                        <Pressable
                          onPress={() => {
                            const remaining = settings.storyWordCountPresets.filter(
                              (item) => item !== count
                            );
                            updateSettings({
                              storyWordCountPresets: remaining,
                              storyWordCount:
                                settings.storyWordCount === count
                                  ? (remaining[0] ?? DEFAULT_STORY_WORD_COUNT)
                                  : settings.storyWordCount,
                            });
                          }}
                          hitSlop={8}
                          accessibilityLabel={`Remove word count ${count}`}
                          style={({ pressed }) => [styles.modelChipRemove, pressed && styles.dimmed]}>
                          <Ionicons name="close" size={14} color={textColor} />
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })}
              </View>
              <View style={styles.addPresetRow}>
                <TextInput
                  value={newWordCountInput}
                  onChangeText={setNewWordCountInput}
                  onSubmitEditing={handleAddWordCountPreset}
                  keyboardType="number-pad"
                  placeholder={`Add count (${MIN_STORY_WORD_COUNT}–${MAX_STORY_WORD_COUNT})`}
                  placeholderTextColor={theme.textSecondary}
                  style={[inputStyle, styles.addPresetInput]}
                />
                <Pressable
                  onPress={handleAddWordCountPreset}
                  style={({ pressed }) => [
                    styles.addPresetButton,
                    { backgroundColor: theme.text },
                    pressed && styles.dimmed,
                  ]}>
                  <ThemedText type="smallBold" style={{ color: theme.background }}>
                    Add
                  </ThemedText>
                </Pressable>
              </View>
            </View>

            {/* Apple Music Storefront & Artwork */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">Apple Music Storefront</ThemedText>
              <TextInput
                value={settings.appleMusicStorefront}
                onChangeText={(text) =>
                  updateSettings({ appleMusicStorefront: text.toLowerCase() })
                }
                placeholder="us"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={5}
                style={inputStyle}
              />
              <View style={styles.chipsRow}>
                {STOREFRONT_PRESETS.map((code) => {
                  const selected = settings.appleMusicStorefront.trim().toLowerCase() === code;
                  return (
                    <Pressable
                      key={code}
                      onPress={() => updateSettings({ appleMusicStorefront: code })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="code"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {code.toUpperCase()}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Card Color Mode</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.useArtworkColors ? 'Color' : 'No Color'}
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                Use Apple Music artwork colors (bgColor, textColor1–3) or keep a neutral dark card.
              </ThemedText>
              <View style={styles.chipsRow}>
                <Pressable
                  onPress={() => updateSettings({ useArtworkColors: true })}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: settings.useArtworkColors
                        ? theme.text
                        : theme.backgroundSelected,
                    },
                  ]}>
                  <ThemedText
                    type="small"
                    style={{ color: settings.useArtworkColors ? theme.background : theme.text }}>
                    Color
                  </ThemedText>
                </Pressable>

                <Pressable
                  onPress={() => updateSettings({ useArtworkColors: false })}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: !settings.useArtworkColors
                        ? theme.text
                        : theme.backgroundSelected,
                    },
                  ]}>
                  <ThemedText
                    type="small"
                    style={{ color: !settings.useArtworkColors ? theme.background : theme.text }}>
                    No Color
                  </ThemedText>
                </Pressable>
              </View>
            </View>

            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Card Aspect Ratio (W/H)</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.cardAspectRatio}
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                Pick a preset or enter a custom width/height ratio (e.g. 4/5, 3/4, 9/16).
              </ThemedText>
              <TextInput
                value={settings.cardAspectRatio}
                onChangeText={(text) => updateSettings({ cardAspectRatio: text })}
                placeholder="4/5"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                style={inputStyle}
              />
              <View style={styles.chipsRow}>
                {CARD_RATIO_PRESETS.map((preset) => {
                  const selected = settings.cardAspectRatio.trim() === preset.value;
                  return (
                    <Pressable
                      key={preset.value}
                      onPress={() => updateSettings({ cardAspectRatio: preset.value })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {preset.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">Items per Row</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Configure how many album cards appear per row on Web and Mobile.
              </ThemedText>

              <View style={styles.sectionHeader}>
                <ThemedText type="small">Web</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.webColumns} / row
                </ThemedText>
              </View>
              <View style={styles.chipsRow}>
                {WEB_COLUMNS_PRESETS.map((cols) => {
                  const selected = settings.webColumns === cols;
                  return (
                    <Pressable
                      key={`web-${cols}`}
                      onPress={() => updateSettings({ webColumns: cols })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {cols}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.sectionHeader}>
                <ThemedText type="small">Mobile</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.mobileColumns} / row
                </ThemedText>
              </View>
              <View style={styles.chipsRow}>
                {MOBILE_COLUMNS_PRESETS.map((cols) => {
                  const selected = settings.mobileColumns === cols;
                  return (
                    <Pressable
                      key={`mobile-${cols}`}
                      onPress={() => updateSettings({ mobileColumns: cols })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {cols}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Cover Artwork Size</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.artworkSize}×{settings.artworkSize}px
                </ThemedText>
              </View>
              <View style={styles.chipsRow}>
                {ARTWORK_SIZE_PRESETS.map((size) => {
                  const selected = settings.artworkSize === size;
                  return (
                    <Pressable
                      key={size}
                      onPress={() => updateSettings({ artworkSize: size })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {size}px
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Promo Banner */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">Card Bottom Banner</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Text and colors of the promo line at the bottom of each card. Leave both texts
                empty to show a plain colored bar.
              </ThemedText>

              <View
                style={[
                  styles.bannerPreview,
                  { backgroundColor: resolveHexColor(settings.bannerBgColor, '#000000') },
                ]}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.bannerPreviewText,
                    {
                      fontSize: settings.bannerFontSize,
                      lineHeight: Math.round(settings.bannerFontSize * (4 / 3)),
                    },
                    { color: resolveHexColor(settings.bannerSloganColor, '#FFFFFF') },
                  ]}>
                  {settings.bannerBrandText.trim() ? (
                    <Text
                      style={{
                        color: resolveHexColor(settings.bannerBrandColor, '#FFD700'),
                        fontWeight: '600',
                      }}>
                      {settings.bannerBrandText.trim()}
                    </Text>
                  ) : null}
                  {settings.bannerBrandText.trim() && settings.bannerSloganText.trim()
                    ? ' — '
                    : ''}
                  {settings.bannerSloganText.trim()}
                </Text>
              </View>

              <ThemedText type="small">Brand text</ThemedText>
              <TextInput
                value={settings.bannerBrandText}
                onChangeText={(text) => updateSettings({ bannerBrandText: text })}
                placeholder="elebean.com"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                style={inputStyle}
              />

              <ThemedText type="small">Slogan text</ThemedText>
              <TextInput
                value={settings.bannerSloganText}
                onChangeText={(text) => updateSettings({ bannerSloganText: text })}
                placeholder="an Apple Music stats app"
                placeholderTextColor={theme.textSecondary}
                autoCorrect={false}
                style={inputStyle}
              />

              <View style={styles.sectionHeader}>
                <ThemedText type="small">Font size</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {MIN_BANNER_FONT_SIZE}–{MAX_BANNER_FONT_SIZE} (scales with card size)
                </ThemedText>
              </View>
              <View style={styles.stepperRow}>
                <Pressable
                  onPress={() => setBannerFontSize(settings.bannerFontSize - 1)}
                  disabled={settings.bannerFontSize <= MIN_BANNER_FONT_SIZE}
                  style={({ pressed }) => [
                    styles.stepperButton,
                    { backgroundColor: theme.backgroundSelected },
                    (pressed || settings.bannerFontSize <= MIN_BANNER_FONT_SIZE) && styles.dimmed,
                  ]}>
                  <ThemedText type="default" style={styles.stepperButtonText}>
                    −
                  </ThemedText>
                </Pressable>

                <ThemedText type="subtitle" style={styles.stepperValue}>
                  {settings.bannerFontSize}
                </ThemedText>

                <Pressable
                  onPress={() => setBannerFontSize(settings.bannerFontSize + 1)}
                  disabled={settings.bannerFontSize >= MAX_BANNER_FONT_SIZE}
                  style={({ pressed }) => [
                    styles.stepperButton,
                    { backgroundColor: theme.backgroundSelected },
                    (pressed || settings.bannerFontSize >= MAX_BANNER_FONT_SIZE) && styles.dimmed,
                  ]}>
                  <ThemedText type="default" style={styles.stepperButtonText}>
                    +
                  </ThemedText>
                </Pressable>
              </View>
              <View style={styles.chipsRow}>
                {BANNER_FONT_SIZE_PRESETS.map((size) => {
                  const selected = settings.bannerFontSize === size;
                  return (
                    <Pressable
                      key={size}
                      onPress={() => setBannerFontSize(size)}
                      style={[
                        styles.chip,
                        { backgroundColor: selected ? theme.text : theme.backgroundSelected },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {size}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>

              {(
                [
                  ['Background color', 'bannerBgColor'],
                  ['Brand text color', 'bannerBrandColor'],
                  ['Slogan text color', 'bannerSloganColor'],
                ] as const
              ).map(([label, key]) => {
                const value = settings[key];
                const isValid = HEX_COLOR_REGEX.test(
                  value.trim().startsWith('#') ? value.trim() : `#${value.trim()}`
                );
                return (
                  <View key={key} style={styles.colorField}>
                    <View style={styles.sectionHeader}>
                      <ThemedText type="small">{label}</ThemedText>
                      {!isValid ? (
                        <ThemedText type="code" style={styles.invalidHex}>
                          invalid hex
                        </ThemedText>
                      ) : null}
                    </View>
                    <View style={styles.colorInputRow}>
                      <View
                        style={[
                          styles.colorSwatchLarge,
                          {
                            backgroundColor: resolveHexColor(value, '#000000'),
                            borderColor: theme.backgroundSelected,
                          },
                        ]}
                      />
                      <TextInput
                        value={value}
                        onChangeText={(text) => updateSettings({ [key]: text })}
                        placeholder="#000000"
                        placeholderTextColor={theme.textSecondary}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        maxLength={7}
                        style={[inputStyle, styles.colorTextInput]}
                      />
                    </View>
                    <View style={styles.chipsRow}>
                      {BANNER_COLOR_PRESETS.map((preset) => (
                        <Pressable
                          key={`${key}-${preset}`}
                          onPress={() => updateSettings({ [key]: preset })}
                          accessibilityLabel={`${label} ${preset}`}
                          style={[
                            styles.colorSwatch,
                            {
                              backgroundColor: preset,
                              borderColor:
                                value.trim().toUpperCase() === preset
                                  ? theme.text
                                  : theme.backgroundSelected,
                              borderWidth: value.trim().toUpperCase() === preset ? 2 : 1,
                            },
                          ]}
                        />
                      ))}
                    </View>
                  </View>
                );
              })}

              <Pressable
                onPress={() =>
                  updateSettings({
                    bannerBrandText: DEFAULT_SETTINGS.bannerBrandText,
                    bannerSloganText: DEFAULT_SETTINGS.bannerSloganText,
                    bannerBgColor: DEFAULT_SETTINGS.bannerBgColor,
                    bannerBrandColor: DEFAULT_SETTINGS.bannerBrandColor,
                    bannerSloganColor: DEFAULT_SETTINGS.bannerSloganColor,
                    bannerFontSize: DEFAULT_SETTINGS.bannerFontSize,
                  })
                }
                style={({ pressed }) => pressed && styles.dimmed}>
                <ThemedText type="linkPrimary">Reset Banner</ThemedText>
              </Pressable>
            </View>

            {/* Sync via JSONBin */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">Sync Settings (JSONBin.io)</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Pack all settings into one JSON and push/pull it across devices. The API key and Bin
                ID are read from .env (EXPO_PUBLIC_JSONBIN_API_KEY / EXPO_PUBLIC_JSONBIN_BIN_ID)
                and are not part of the synced JSON.
              </ThemedText>

              {!sync.isConfigured ? (
                <ThemedText type="small" style={styles.invalidHex}>
                  EXPO_PUBLIC_JSONBIN_API_KEY is not set in .env.
                </ThemedText>
              ) : null}

              <View style={styles.syncButtonsRow}>
                <Pressable
                  onPress={sync.push}
                  disabled={isSyncing || !sync.isConfigured}
                  style={({ pressed }) => [
                    styles.syncButton,
                    { backgroundColor: theme.text },
                    (pressed || isSyncing || !sync.isConfigured) && styles.dimmed,
                  ]}>
                  {sync.status === 'pushing' ? (
                    <ActivityIndicator size="small" color={theme.background} />
                  ) : (
                    <Ionicons name="cloud-upload-outline" size={16} color={theme.background} />
                  )}
                  <ThemedText type="smallBold" style={{ color: theme.background }}>
                    Push
                  </ThemedText>
                </Pressable>

                <Pressable
                  onPress={sync.pull}
                  disabled={isSyncing || !sync.isConfigured}
                  style={({ pressed }) => [
                    styles.syncButton,
                    { backgroundColor: theme.backgroundSelected },
                    (pressed || isSyncing || !sync.isConfigured) && styles.dimmed,
                  ]}>
                  {sync.status === 'pulling' ? (
                    <ActivityIndicator size="small" color={theme.text} />
                  ) : (
                    <Ionicons name="cloud-download-outline" size={16} color={theme.text} />
                  )}
                  <ThemedText type="smallBold">Pull</ThemedText>
                </Pressable>
              </View>

              {sync.message ? (
                <ThemedText
                  type="small"
                  style={sync.message.kind === 'error' ? styles.invalidHex : styles.syncSuccess}>
                  {sync.message.text}
                </ThemedText>
              ) : null}
            </View>

            {/* Reset All */}
            <Pressable
              onPress={resetSettings}
              style={({ pressed }) => [
                styles.resetAllButton,
                { borderColor: theme.backgroundSelected },
                pressed && styles.dimmed,
              ]}>
              <ThemedText type="smallBold" style={styles.resetAllText}>
                Reset All Settings to Defaults
              </ThemedText>
            </Pressable>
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
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  versionBadge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    borderWidth: 1,
  },
  section: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  stepperButton: {
    width: 44,
    height: 44,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonText: {
    fontSize: 22,
    fontWeight: '700',
  },
  stepperValue: {
    minWidth: 40,
    textAlign: 'center',
    fontSize: 28,
    lineHeight: 34,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 2,
    borderRadius: Spacing.four,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    fontSize: 15,
  },
  promptInput: {
    minHeight: 180,
    lineHeight: 20,
  },
  modelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingRight: Spacing.two,
  },
  modelChipLabel: {
    paddingVertical: 2,
  },
  modelChipRemove: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPresetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  addPresetInput: {
    flex: 1,
    minWidth: 0,
  },
  addPresetButton: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two + 2,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerPreview: {
    paddingVertical: 8,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerPreviewText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
    textAlign: 'center',
  },
  colorField: {
    gap: Spacing.two,
  },
  colorInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  colorTextInput: {
    flex: 1,
  },
  colorSwatchLarge: {
    width: 40,
    height: 40,
    borderRadius: Spacing.two,
    borderWidth: 1,
  },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  syncButtonsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  syncButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
  },
  syncSuccess: {
    color: '#30a46c',
  },
  invalidHex: {
    color: '#e5484d',
  },
  resetAllButton: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetAllText: {
    color: '#e5484d',
  },
  dimmed: {
    opacity: 0.55,
  },
});
