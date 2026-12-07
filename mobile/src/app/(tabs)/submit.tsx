
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from 'react';

import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { Text, TextInput } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as ImagePicker from 'expo-image-picker';

// Bloom components
import { BloomButton } from '../../components/BloomButton';
import { BloomFilterChip } from '../../components/BloomFilterChip';
import { BloomLogo } from '../../components/BloomLogo';
import { BloomScreen } from '../../components/BloomScreen';
import { LocationPicker } from '../../components/LocationPicker';
import { SubmissionStatusCard } from '../../components/SubmissionStatusCard';

// Theme and styling
import { ControlSize, Radii, Spacing } from '../../constants/theme';
import { colors } from '../../theme/colors';
import { displayTypography } from '../../theme/typography';

// Utilities
import {
  monthNames,
  type MonthName as Month,
} from '../../utils/calendar';

import {
  isSupportedPhotoType,
  validatePhotoPresignRequest,
  validateSubmissionCreateRequest,
} from '../../utils/submissionValidation';

// Services
import {
  submissionQueueStorage,
} from '../../services/submissionQueueStorage';

// Types
import type { PlantLocation } from '../../types/location';
import type { SubmissionPhoto } from '../../api/submissionApi';
import type {
  SubmissionQueueItem,
} from '../../types/submissionQueue';


// ============================================================
// Constants and helper functions
// ============================================================

type WindowEnd = 'start' | 'end';

const cameraAvailable =
  Platform.OS === 'android' ||
  Platform.OS === 'ios';

/**
 * Development-only account identifier.
 *
 * Replace this with the authenticated user's ID
 * when the shared authentication service is available.
 */
const LOCAL_TEST_OWNER =
  'dddddddd-0000-4000-8000-000000000002';

const localQueueAvailable =
  __DEV__ && submissionQueueStorage.persistent;

function createLocalTestId(): string {
  const time = Date.now()
    .toString(16)
    .padStart(12, '0');

  return `dddddddd-0000-4000-8000-${time}`;
}

function describeWindow(
  start: Month | null,
  end: Month | null,
): string {
  if (!start || !end) {
    return start || end
      ? 'Flowering window incomplete'
      : 'Flowering window unknown';
  }

  if (start === end) {
    return start;
  }

  const crossesYear =
    monthNames.indexOf(end) <
    monthNames.indexOf(start);

  return `${start} – ${end}${
    crossesYear ? ' (ends next year)' : ''
  }`;
}


// ============================================================
// Month selector component
// ============================================================

interface MonthSelectorProps {
  label: string;
  value: Month | null;
  expanded: boolean;
  invalid: boolean;
  onToggle: () => void;
  onSelect: (value: Month | null) => void;
}

function MonthSelector({
  label,
  value,
  expanded,
  invalid,
  onToggle,
  onSelect,
}: MonthSelectorProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.monthLabel}>
        {label}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? 'Not sure'}`}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.monthTrigger,
          invalid && styles.invalidTrigger,
          focused && styles.focusedTrigger,
        ]}
      >
        <Text style={styles.monthValue}>
          {value ?? 'Not sure'}
        </Text>

        <MaterialCommunityIcons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={colors.leafGreen}
          aria-hidden
        />
      </Pressable>

      {expanded && (
        <View style={styles.monthChoices}>
          {[null, ...monthNames].map((month) => (
            <BloomFilterChip
              key={month ?? 'unknown'}
              label={month ?? 'Not sure'}
              selected={value === month}
              onPress={() => onSelect(month)}
            />
          ))}
        </View>
      )}
    </View>
  );
}


// ============================================================
// Reusable form field component
// ============================================================

type FieldProps = {
  label: string;
  help?: string;
  errorMessage?: string;
  required?: boolean;
} & Pick<
  ComponentProps<typeof TextInput>,
  | 'value'
  | 'onChangeText'
  | 'placeholder'
  | 'multiline'
  | 'numberOfLines'
  | 'disabled'
>;

function Field({
  label,
  help,
  errorMessage,
  required,
  multiline,
  ...input
}: FieldProps) {
  const visibleLabel = required
    ? `${label} *`
    : `${label} (optional)`;

  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {visibleLabel}
      </Text>

      <TextInput
        {...input}
        mode="outlined"
        multiline={multiline}
        accessibilityLabel={
          required
            ? `${label}, required`
            : visibleLabel
        }
        error={Boolean(errorMessage)}
        outlineStyle={styles.outline}
        outlineColor={colors.border}
        activeOutlineColor={colors.purple}
        style={styles.input}
        contentStyle={[
          styles.inputContent,
          multiline && styles.multiline,
        ]}
      />

      {help && (
        <Text style={styles.caption}>
          {help}
        </Text>
      )}

      {errorMessage && (
        <Text style={styles.error}>
          {errorMessage}
        </Text>
      )}
    </View>
  );
}


// ============================================================
// Main submission screen
// ============================================================

export default function SubmitScreen() {

  // ----------------------------------------------------------
  // Photograph state
  // ----------------------------------------------------------

  const [imageUri, setImageUri] =
    useState<string | null>(null);

  const [selectedPhoto, setSelectedPhoto] =
    useState<SubmissionPhoto | null>(null);

  const [photoError, setPhotoError] = useState('');
  const [picking, setPicking] = useState(false);

  const pickerOpen = useRef(false);


  // ----------------------------------------------------------
  // Plant information
  // ----------------------------------------------------------

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');

  const [confirmedLocation, setConfirmedLocation] =
    useState<PlantLocation | null>(null);


  // ----------------------------------------------------------
  // Approximate flowering window
  // ----------------------------------------------------------

  const [startMonth, setStartMonth] =
    useState<Month | null>(null);

  const [endMonth, setEndMonth] =
    useState<Month | null>(null);

  const [openMonthSelector, setOpenMonthSelector] =
    useState<WindowEnd | null>(null);


  // ----------------------------------------------------------
  // Actual flowering dates
  // ----------------------------------------------------------

  const [bloomStart, setBloomStart] = useState('');
  const [bloomEnd, setBloomEnd] = useState('');


  // ----------------------------------------------------------
  // Preview and validation state
  // ----------------------------------------------------------

  const [attempted, setAttempted] = useState(false);

  const [feedback, setFeedback] =
    useState<'missing' | 'ready' | null>(null);


  // ----------------------------------------------------------
  // Persistent submission queue state
  // ----------------------------------------------------------

  const [savedItems, setSavedItems] =
    useState<SubmissionQueueItem[]>([]);

  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] =
    useState(localQueueAvailable);

  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  const saveActive = useRef(false);

  // Prevent repeatedly saving an unchanged form
  // during the current screen session.
  const lastSavedSignature = useRef<string | null>(null);


  // ----------------------------------------------------------
  // Derived validation values
  // ----------------------------------------------------------

  const missingPhoto = !imageUri;

  const missingName = !name.trim();

  const missingLocation =
    !location.trim() &&
    confirmedLocation === null;

  const incompleteWindow =
    (startMonth === null) !==
    (endMonth === null);

  const windowSummary =
    describeWindow(startMonth, endMonth);


  // ==========================================================
  // Restore saved submissions
  // ==========================================================

  useEffect(() => {
    if (!localQueueAvailable) {
      return;
    }

    let mounted = true;

    submissionQueueStorage
      .list(LOCAL_TEST_OWNER)
      .then((items) => {
        if (mounted) {
          setSavedItems(items);
        }
      })
      .catch(() => {
        if (mounted) {
          setSaveError(
            'Saved test submissions could not be loaded.',
          );
        }
      })
      .finally(() => {
        if (mounted) {
          setRestoring(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);


  // ==========================================================
  // Photograph selection
  // ==========================================================

  const pickPhoto = async (
    source: 'gallery' | 'camera',
  ) => {
    if (
      pickerOpen.current ||
      saveActive.current ||
      (source === 'camera' && !cameraAvailable)
    ) {
      return;
    }

    pickerOpen.current = true;

    setPicking(true);
    setPhotoError('');

    try {
      if (source === 'camera') {
        const permission =
          await ImagePicker.requestCameraPermissionsAsync();

        if (!permission.granted) {
          setPhotoError(
            permission.canAskAgain
              ? 'Camera permission was denied. Try again or choose a photo from your library.'
              : 'Camera access is off. Enable it in device settings or choose a photo from your library.',
          );

          return;
        }
      }

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsMultipleSelection: false,
      };

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);

      if (!result.canceled && result.assets[0]?.uri) {
        const asset = result.assets[0];

        setImageUri(asset.uri);
        setSelectedPhoto(null);
        setFeedback(null);
        setSaveMessage('');
        setSaveError('');

        // The existing photograph preview is preserved
        // even when metadata is unavailable.
        if (
          !isSupportedPhotoType(asset.mimeType) ||
          typeof asset.fileSize !== 'number'
        ) {
          setPhotoError(
            'This photograph can be previewed, but its format or file size could not be verified for submission.',
          );

          return;
        }

        const metadata = {
          content_type: asset.mimeType,
          size_bytes: asset.fileSize,
        };

        const validation =
          validatePhotoPresignRequest(metadata);

        if (!validation.valid) {
          setPhotoError(
            'Choose a JPEG, PNG or HEIC photograph no larger than 10 MiB.',
          );

          return;
        }

        setSelectedPhoto({
          uri: asset.uri,
          metadata,
        });
      }
    } catch {
      setPhotoError(
        source === 'camera'
          ? 'Could not open the camera. Try again or choose a photo from your library.'
          : 'Could not open the photo library. Check photo access and try again.',
      );
    } finally {
      pickerOpen.current = false;
      setPicking(false);
    }
  };


  // ==========================================================
  // Remove selected photograph
  // ==========================================================

  const removePhoto = () => {
    if (saveActive.current) {
      return;
    }

    setImageUri(null);
    setSelectedPhoto(null);
    setPhotoError('');
    setFeedback(null);
    setSaveMessage('');
    setSaveError('');
  };


  // ==========================================================
  // Location handling
  // ==========================================================

  const handleLocationChange = (
    selected: PlantLocation | null,
  ) => {
    setConfirmedLocation(selected);
    setFeedback(null);
    setSaveMessage('');
    setSaveError('');
  };


  // ==========================================================
  // Approximate sighting preview
  // ==========================================================

  const preview = () => {
    Keyboard.dismiss();

    setAttempted(true);

    setFeedback(
      missingPhoto ||
      missingName ||
      missingLocation ||
      incompleteWindow
        ? 'missing'
        : 'ready',
    );
  };


  // ==========================================================
  // Flowering month selection
  // ==========================================================

  const toggleMonth = (end: WindowEnd) => {
    Keyboard.dismiss();

    setOpenMonthSelector(
      openMonthSelector === end
        ? null
        : end,
    );
  };

  const selectMonth = (
    end: WindowEnd,
    month: Month | null,
  ) => {
    if (end === 'start') {
      setStartMonth(month);
    } else {
      setEndMonth(month);
    }

    setOpenMonthSelector(null);
    setFeedback(null);
  };


  // ==========================================================
  // Save sighting to persistent local storage
  // ==========================================================

  const saveSighting = async () => {
    if (
      !localQueueAvailable ||
      saveActive.current ||
      restoring ||
      picking ||
      pickerOpen.current
    ) {
      return;
    }

    Keyboard.dismiss();

    setSaveMessage('');
    setSaveError('');

    // A supported photograph is required.
    if (!selectedPhoto) {
      setSaveError(
        'Choose a supported photograph before saving.',
      );

      return;
    }

    // The submission contract requires coordinates.
    if (!confirmedLocation) {
      setSaveError(
        'Confirm a GPS or manual map location before saving.',
      );

      return;
    }

    // Preserve the optional location description
    // alongside the contributor's sighting notes.
    const description = [
      location.trim()
        ? `Location: ${location.trim()}`
        : '',
      note.trim(),
    ]
      .filter(Boolean)
      .join('\n');

    const payload = {
      new_plant_name: name.trim(),
      lat: confirmedLocation.coordinates.latitude,
      lng: confirmedLocation.coordinates.longitude,
      bloom_start: bloomStart.trim(),
      bloom_end: bloomEnd.trim(),
      description,
    };

    // Validate using the existing contract rules.
    // The actual photograph key is issued during delivery.
    const validation =
      validateSubmissionCreateRequest({
        ...payload,
        photo_key: 'local-validation-only',
      });

    if (!validation.valid) {
      setSaveError(
        validation.errors
          .map((issue) => issue.message)
          .join('\n'),
      );

      return;
    }

    const signature = JSON.stringify({
      payload,
      photo: selectedPhoto,
    });

    if (lastSavedSignature.current === signature) {
      setSaveMessage(
        'This sighting has already been saved on this device.',
      );

      return;
    }

    saveActive.current = true;
    setSaving(true);

    try {
      const saved =
        await submissionQueueStorage.saveNew({
          id: createLocalTestId(),
          ownerId: LOCAL_TEST_OWNER,
          payload,
          photo: selectedPhoto,
        });

      lastSavedSignature.current = signature;

      setSavedItems((previous) => [
        saved,
        ...previous,
      ]);

      setSaveMessage(
        'Test sighting saved on this device. Nothing has been sent to the backend.',
      );
    } catch {
      setSaveError(
        'The sighting could not be saved. Your form has been retained.',
      );
    } finally {
      saveActive.current = false;
      setSaving(false);
    }
  };


  // ==========================================================
  // Screen layout
  // ==========================================================

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      enabled={Platform.OS === 'ios'}
      behavior="padding"
    >
      <BloomScreen
        botanical
        contentContainerStyle={styles.content}
        header={
          <View style={styles.header}>
            <BloomLogo />

            <Text
              accessibilityRole="header"
              style={displayTypography.screenHeading}
            >
              New sighting
            </Text>

            <Text style={styles.body}>
              Add one clear photo and describe what you saw.
              A rough flowering window is enough for a preview.
            </Text>
          </View>
        }
      >
        <View style={styles.form}>

          {/* ==================================================
              Section 1: Plant photograph
              ================================================== */}

          <View style={styles.field}>
            <Text style={styles.label}>
              Plant photo *
            </Text>

            <View style={styles.photoPanel}>
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
                  style={styles.preview}
                  resizeMode="contain"
                  accessibilityLabel="Selected plant photograph"
                />
              ) : (
                <MaterialCommunityIcons
                  name="camera-plus-outline"
                  size={40}
                  color={colors.leafGreen}
                  aria-hidden
                />
              )}

              <Text style={styles.caption}>
                One image. Flower close-ups work best.
              </Text>

              <BloomButton
                variant="secondary"
                label={
                  imageUri
                    ? 'Replace photo'
                    : 'Choose a photo'
                }
                accessibilityLabel={
                  imageUri
                    ? 'Replace plant photo'
                    : 'Choose one plant photo, required'
                }
                disabled={picking || saving}
                width="100%"
                onPress={() => pickPhoto('gallery')}
              />

              {cameraAvailable && (
                <BloomButton
                  variant="secondary"
                  label="Take a photo"
                  width="100%"
                  disabled={picking || saving}
                  onPress={() => pickPhoto('camera')}
                />
              )}

              {imageUri && (
                <BloomButton
                  variant="secondary"
                  label="Remove photo"
                  width="100%"
                  disabled={picking || saving}
                  onPress={removePhoto}
                />
              )}
            </View>

            {photoError !== '' && (
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={styles.error}
              >
                {photoError}
              </Text>
            )}

            {attempted && missingPhoto && (
              <Text style={styles.error}>
                Choose one plant photo.
              </Text>
            )}
          </View>


          {/* ==================================================
              Section 2: Plant name
              ================================================== */}

          <Field
            label="Plant or tree name"
            required
            value={name}
            disabled={saving}
            onChangeText={(value) => {
              setName(value);
              setFeedback(null);
              setSaveMessage('');
              setSaveError('');
            }}
            placeholder="e.g. Common Lilac"
            help="If you aren’t sure, enter “Unknown plant”."
            errorMessage={
              attempted && missingName
                ? 'Enter a plant name or “Unknown plant”.'
                : undefined
            }
          />


          {/* ==================================================
              Section 3: Location
              ================================================== */}

          <View style={styles.field}>
            <LocationPicker
              value={confirmedLocation}
              onChange={handleLocationChange}
            />

            <Field
              label="Location description"
              value={location}
              disabled={saving}
              onChangeText={(value) => {
                setLocation(value);
                setFeedback(null);
                setSaveMessage('');
                setSaveError('');
              }}
              placeholder="Park, suburb or street"
              help="A description can be used for a preview. Saving a submission requires a confirmed map location."
            />

            {attempted && missingLocation && (
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={styles.error}
              >
                Confirm a map location or enter a
                location description.
              </Text>
            )}
          </View>


          {/* ==================================================
              Section 4: Approximate flowering window
              ================================================== */}

          <View style={styles.field}>
            <Text style={styles.label}>
              Blooming window (optional)
            </Text>

            <Text style={styles.caption}>
              Choose both months, or leave both as Not sure.
              Windows use Southern Hemisphere months.
            </Text>

            <MonthSelector
              label="Start month"
              value={startMonth}
              expanded={openMonthSelector === 'start'}
              invalid={
                attempted &&
                incompleteWindow &&
                startMonth === null
              }
              onToggle={() => toggleMonth('start')}
              onSelect={(month) => selectMonth('start', month)}
            />

            <MonthSelector
              label="End month"
              value={endMonth}
              expanded={openMonthSelector === 'end'}
              invalid={
                attempted &&
                incompleteWindow &&
                endMonth === null
              }
              onToggle={() => toggleMonth('end')}
              onSelect={(month) => selectMonth('end', month)}
            />

            <Text
              accessibilityLiveRegion="polite"
              style={styles.caption}
            >
              {windowSummary}
            </Text>

            {attempted && incompleteWindow && (
              <Text style={styles.error}>
                Choose the missing month or set both
                months to Not sure.
              </Text>
            )}
          </View>


          {/* ==================================================
              Section 5: Actual flowering dates
              Development-only submission fields
              ================================================== */}

          {localQueueAvailable && (
            <View style={styles.field}>
              <Text style={styles.label}>
                Flowering dates for submission
              </Text>

              <Text style={styles.caption}>
                Enter the actual flowering dates if known.
                Both dates are required to save a submission
                for delivery. Use the format YYYY-MM-DD.
              </Text>

              <Field
                label="Flowering start date"
                required
                value={bloomStart}
                disabled={saving}
                onChangeText={(value) => {
                  setBloomStart(value);
                  setSaveMessage('');
                  setSaveError('');
                }}
                placeholder="YYYY-MM-DD"
              />

              <Field
                label="Flowering end date"
                required
                value={bloomEnd}
                disabled={saving}
                onChangeText={(value) => {
                  setBloomEnd(value);
                  setSaveMessage('');
                  setSaveError('');
                }}
                placeholder="YYYY-MM-DD"
              />
            </View>
          )}


          {/* ==================================================
              Section 6: Sighting description
              ================================================== */}

          <Field
            label="What did you see?"
            value={note}
            disabled={saving}
            onChangeText={(value) => {
              setNote(value);
              setFeedback(null);
              setSaveMessage('');
              setSaveError('');
            }}
            placeholder="e.g. Buds are opening on the south side"
            multiline
            numberOfLines={4}
          />


          {/* ==================================================
              Section 7: Sighting guidance
              ================================================== */}

          <View style={styles.notice}>
            <Text style={styles.noticeText}>
              Use a photo you took yourself. A clear
              flower close-up and accurate location
              help identify the plant.
            </Text>
          </View>


          {/* ==================================================
              Section 8: Existing preview functionality
              ================================================== */}

          <BloomButton
            label="Preview sighting"
            width="100%"
            disabled={picking || saving}
            onPress={preview}
          />

          {feedback && (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={
                feedback === 'missing'
                  ? styles.error
                  : styles.noticeText
              }
            >
              {feedback === 'missing'
                ? 'Check the fields marked above to preview your sighting.'
                : 'Sighting preview is ready. Your details were checked locally. Nothing was saved or uploaded by this preview.'}
            </Text>
          )}

          <Text style={styles.caption}>
            Previewing checks your information locally.
            Backend publication is not connected yet.
          </Text>


          {/* ==================================================
              Section 9: Persistent local submission
              Development only
              ================================================== */}

          {localQueueAvailable && (
            <View style={styles.queueSection}>
              <View style={styles.notice}>
                <Text style={styles.noticeText}>
                  Development testing: sightings are saved
                  locally under a test account. Backend
                  delivery is not connected.
                </Text>
              </View>

              <BloomButton
                label={
                  saving
                    ? 'Saving sighting...'
                    : restoring
                      ? 'Loading saved sightings...'
                      : 'Save test sighting'
                }
                width="100%"
                disabled={
                  saving ||
                  picking ||
                  restoring
                }
                onPress={() => {
                  void saveSighting();
                }}
              />

              {saveError !== '' && (
                <Text
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={styles.error}
                >
                  {saveError}
                </Text>
              )}

              {saveMessage !== '' && (
                <View style={styles.notice}>
                  <Text
                    accessibilityLiveRegion="polite"
                    style={styles.noticeText}
                  >
                    {saveMessage}
                  </Text>
                </View>
              )}


              {/* ==============================================
                  Section 10: Saved submission status
                  ============================================== */}

              <Text
                accessibilityRole="header"
                style={styles.queueHeading}
              >
                Saved test sightings ({savedItems.length})
              </Text>

              {restoring && (
                <Text style={styles.caption}>
                  Loading saved sightings...
                </Text>
              )}

              {!restoring && savedItems.length === 0 && (
                <Text style={styles.caption}>
                  No saved sightings yet.
                </Text>
              )}

              {savedItems.map((item) => (
                <SubmissionStatusCard
                  key={item.id}
                  item={item}
                  busy
                  simulation
                  onRetry={() => {}}
                />
              ))}

              {savedItems.length > 0 && (
                <Text style={styles.caption}>
                  Your saved sightings and photographs
                  are retained on this device. Delivery
                  and retry will become available when
                  the authenticated submission API is
                  connected.
                </Text>
              )}
            </View>
          )}

        </View>
      </BloomScreen>
    </KeyboardAvoidingView>
  );
}


// ============================================================
// Styles
// ============================================================

const styles = StyleSheet.create({

  // ----------------------------------------------------------
  // Screen layout
  // ----------------------------------------------------------

  screen: {
    flex: 1,
  },

  content: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
  },

  header: {
    gap: Spacing.twelve,
  },

  body: {
    color: colors.deepPlum,
    fontSize: 17,
    lineHeight: 26,
  },

  form: {
    gap: Spacing.four,
    marginTop: Spacing.four,
  },

  field: {
    gap: Spacing.two,
  },


  // ----------------------------------------------------------
  // Labels
  // ----------------------------------------------------------

  label: {
    color: colors.leafGreen,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 16,
  },

  caption: {
    color: colors.leafGreen,
    fontSize: 14,
    lineHeight: 22,
  },

  error: {
    color: colors.pollenText,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 14,
    lineHeight: 21,
  },


  // ----------------------------------------------------------
  // Month selectors
  // ----------------------------------------------------------

  monthLabel: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 15,
  },

  monthValue: {
    flex: 1,
    minWidth: 0,
    color: colors.deepPlum,
    fontSize: 17,
  },

  monthTrigger: {
    minHeight: ControlSize.minimumTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    backgroundColor: colors.white,
    borderRadius: Radii[16],
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },

  invalidTrigger: {
    borderColor: colors.pollenText,
  },

  focusedTrigger: {
    outlineColor: colors.deepPlum,
    outlineWidth: 2,
    outlineStyle: 'solid',
  },

  monthChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },


  // ----------------------------------------------------------
  // Photograph panel
  // ----------------------------------------------------------

  photoPanel: {
    minHeight: 185,
    backgroundColor: colors.palePurple,
    borderRadius: Radii[24],
    borderColor: colors.leafGreen,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
    gap: Spacing.twelve,
  },

  preview: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radii[12],
    backgroundColor: colors.petalWhite,
  },


  // ----------------------------------------------------------
  // Text inputs
  // ----------------------------------------------------------

  outline: {
    borderRadius: Radii[16],
  },

  input: {
    backgroundColor: colors.white,
    minHeight: ControlSize.minimumTouch,
  },

  inputContent: {
    fontSize: 17,
    fontFamily: 'NotoSans_400Regular',
  },

  multiline: {
    minHeight: 120,
    textAlignVertical: 'top',
  },


  // ----------------------------------------------------------
  // Information notices
  // ----------------------------------------------------------

  notice: {
    borderRadius: Radii[20],
    backgroundColor: colors.paleGreen,
    padding: Spacing.three,
  },

  noticeText: {
    color: colors.deepPlum,
    fontSize: 15,
    lineHeight: 23,
  },


  // ----------------------------------------------------------
  // Persistent submission queue
  // ----------------------------------------------------------

  queueSection: {
    gap: Spacing.three,
    marginTop: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  queueHeading: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 20,
    lineHeight: 28,
  },
});
