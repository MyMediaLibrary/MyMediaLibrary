import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const appSource = fs.readFileSync(path.resolve(__dirname, '../../../app/js/app.js'), 'utf8');
const appCss = fs.readFileSync(path.resolve(__dirname, '../../../app/css/app.css'), 'utf8');
const settingsSource = fs.readFileSync(path.resolve(__dirname, '../../../app/js/settings.js'), 'utf8');
const statsSource = fs.readFileSync(path.resolve(__dirname, '../../../app/js/stats.js'), 'utf8');
const eventsSource = fs.readFileSync(path.resolve(__dirname, '../../../app/js/events.js'), 'utf8');
const indexSource = fs.readFileSync(path.resolve(__dirname, '../../../app/index.html'), 'utf8');
const frI18n = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../app/i18n/fr.json'), 'utf8'));
const enI18n = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../app/i18n/en.json'), 'utf8'));
const scannerSource = fs.readFileSync(path.resolve(__dirname, '../../../backend/scanner.py'), 'utf8');
const composeSource = fs.readFileSync(path.resolve(__dirname, '../../../compose.yaml'), 'utf8');
const readmeSource = fs.readFileSync(path.resolve(__dirname, '../../../README.md'), 'utf8');
const docsFrSource = fs.readFileSync(path.resolve(__dirname, '../../../docs/fr.md'), 'utf8');
const docsEnSource = fs.readFileSync(path.resolve(__dirname, '../../../docs/en.md'), 'utf8');

function functionBlock(source, functionName, nextFunctionName) {
  let start = source.indexOf(`function ${functionName}(`);
  if (start === -1) start = source.indexOf(`async function ${functionName}(`);
  assert.notEqual(start, -1, `Function ${functionName} not found`);
  if (!nextFunctionName) return source.slice(start);
  let end = source.indexOf(`\n  function ${nextFunctionName}(`, start);
  if (end === -1) end = source.indexOf(`\n  async function ${nextFunctionName}(`, start);
  assert.notEqual(end, -1, `Following function ${nextFunctionName} not found`);
  return source.slice(start, end);
}

test('renderQualityFilter renders slider + include_no_score control and has no stale noneCount reference', () => {
  const block = functionBlock(appSource, 'renderQualityFilter', 'renderResolutionFilter');
  assert.match(block, /score-slider-min/, 'renderQualityFilter should render minimum score slider');
  assert.match(block, /score-slider-max/, 'renderQualityFilter should render maximum score slider');
  assert.match(block, /filters\.score\.include_no_score/, 'renderQualityFilter should render include-no-score checkbox');
  assert.doesNotMatch(block, /\bnoneCount\b/, 'renderQualityFilter should not reference stale noneCount');
});

test('quality select-all wiring is mapped in _dropdownSelectAll', () => {
  const block = functionBlock(appSource, '_dropdownSelectAll', 'toggleProviderFilter');
  assert.match(block, /'qualitySection': activeQualityLevels/, 'qualitySection should be mapped for select-all');
  assert.match(block, /'qualitySectionMobile': activeQualityLevels/, 'qualitySectionMobile should be mapped for select-all');
  assert.match(block, /'folderSection': activeFolders/, 'folderSection should be mapped for select-all');
  assert.match(block, /'folderSectionMobile': activeFolders/, 'folderSectionMobile should be mapped for select-all');
});


test('renderQualityFilter auto-unchecks include_no_score only when leaving default range', () => {
  const block = functionBlock(appSource, 'renderQualityFilter', 'renderResolutionFilter');
  assert.match(block, /const prevDefault = scoreMin === 0 && scoreMax === 100;/, 'slider update should track default-range transition');
  assert.match(block, /if \(prevDefault && !nowDefault\) includeNoScore = false;/, 'include_no_score should auto-uncheck when restricting score range');
  assert.doesNotMatch(block, /if \(!nowDefault\) includeNoScore = true;/, 'include_no_score should never be auto-rechecked');
});

test('renderQualityFilter keeps drag updates visual-only and commits filtering on release', () => {
  const block = functionBlock(appSource, 'renderQualityFilter', 'renderResolutionFilter');
  assert.match(block, /function updateDraftFromSlider\(changed\)/, 'renderQualityFilter should track draft score values during drag');
  assert.match(block, /function commitDraftScoreRange\(\)/, 'renderQualityFilter should separate commit from draft updates');
  assert.match(block, /minInput\?\.addEventListener\('input', function\(\) \{ updateDraftFromSlider\('min'\); \}\);/, 'min slider input should only update draft values');
  assert.match(block, /maxInput\?\.addEventListener\('input', function\(\) \{ updateDraftFromSlider\('max'\); \}\);/, 'max slider input should only update draft values');
  assert.match(block, /addEventListener\('change', commitDraftScoreRange\)/, 'slider should commit score range on change');
  assert.match(block, /addEventListener\('pointerup', commitDraftScoreRange\)/, 'slider should commit score range on pointer release');
});

test('standard dropdown sorting is centralized and stable by count then label', () => {
  const sortBlock = functionBlock(appSource, 'sortFilterOptionsByCount', 'buildDropdownFilterModel');
  assert.match(sortBlock, /if \(b\.count !== a\.count\) return b\.count - a\.count;/, 'options should be sorted by descending dynamic count');
  assert.match(sortBlock, /localeCompare\(/, 'equal counts should use stable label-based tie-breaker');

  const modelBlock = functionBlock(appSource, 'buildDropdownFilterModel', 'renderFilterDropdown');
  assert.match(modelBlock, /sortFilterOptionsByCount\(remaining, getDisplay\)/, 'dropdown model should use centralized sort helper');
  assert.match(modelBlock, /\.filter\(option => option\.count > 0 \|\| activeLookup\.has\(option\.key\)\)/, 'dropdown model should keep zero-count options only when currently active');
  assert.match(modelBlock, /activeKeys\.forEach/, 'dropdown model should restore active keys missing from counts');
});

test('renderFilterDropdown hides empty filters when no positive-count options remain', () => {
  const block = functionBlock(appSource, 'renderFilterDropdown', 'normalizeScoreRangeKey');
  assert.match(block, /if \(!keys\.length && activeSet\.size === 0\) \{ sec\.style\.display = 'none'; return; \}/, 'dropdown should stay visible when active values must remain clearable');
  assert.match(block, /buildDropdownFilterModel\(\{ counts, getDisplay, pinFirst, activeSet, sortOptions \}\)/, 'dropdown model should receive active set to preserve active zero-count options');
});

test('score filter is forced to last position after filter rendering', () => {
  const block = functionBlock(appSource, 'onFilter', 'syncTypePills');
  assert.match(block, /renderQualityFilter\(\);/, 'score filter should be rendered in onFilter');
  assert.match(block, /ensureScoreFilterLast\(\);/, 'score filter should be repositioned to last slot after rendering');
});

test('restoreState restores persisted quality exclude mode', () => {
  const block = functionBlock(appSource, 'restoreState');
  assert.match(block, /s\.qualityExclude !== undefined/, 'restoreState should read qualityExclude from persisted mediaState');
  assert.match(block, /qualityExclude\s*=\s*!!s\.qualityExclude/, 'restoreState should restore qualityExclude boolean');
});

test('score feature visibility is centrally applied and sanitizes stale score state', () => {
  const block = functionBlock(appSource, 'applyScoreFeatureVisibility', 'hasActiveFilters');
  assert.match(block, /if\s*\(!scoreOn\)\s*sanitizeScoreState\(\)/, 'score visibility should sanitize stale score state when disabled');
  assert.match(block, /option\.style\.display = scoreOn \? '' : 'none'/, 'score sort options should be hidden when score is disabled');
});

test('global reset clears sidebar, recommendations, and stats-local filters', () => {
  const hasActiveBlock = functionBlock(appSource, 'hasActiveFilters', 'updateGlobalResetButtons');
  assert.match(hasActiveBlock, /recommendationTypeFilters\.size > 0/, 'global active-filter state should include recommendation type filters');
  assert.match(hasActiveBlock, /recommendationPriorityFilters\.size > 0/, 'global active-filter state should include recommendation priority filters');
  assert.match(hasActiveBlock, /hasActiveRecommendationStatsFilters/, 'global active-filter state should include stats recommendation local filters');
  const resetBlock = functionBlock(appSource, 'resetAllFilters', 'sortFilterOptionsByCount');
  assert.match(resetBlock, /recommendationTypeFilters\.clear\(\)/, 'global reset should clear recommendation type filters');
  assert.match(resetBlock, /recommendationPriorityFilters\.clear\(\)/, 'global reset should clear recommendation priority filters');
  assert.match(resetBlock, /resetRecommendationStatsFilters\?\.\(\{ render: false \}\)/, 'global reset should clear stats recommendation local filters before rerendering');
  assert.match(statsSource, /function resetRecommendationStatsFilters\(options = \{\}\)/, 'stats module should expose a reset helper for local recommendation filters');
  assert.match(statsSource, /window\.MMLStats = \{[\s\S]*resetRecommendationStatsFilters[\s\S]*hasActiveRecommendationStatsFilters/, 'stats reset helper should be exported through MMLStats');
});

test('quality filter hard-disables itself when score feature is disabled', () => {
  const block = functionBlock(appSource, 'renderQualityFilter', 'renderResolutionFilter');
  assert.match(block, /if\s*\(!isScoreEnabled\(\)\)\s*\{/, 'renderQualityFilter should early-return when score is disabled');
});

test('renderResolutionFilter uses shared dropdown with include/exclude toggles', () => {
  const block = functionBlock(appSource, 'renderResolutionFilter', 'onFilter');
  assert.match(block, /renderFilterDropdown\(/, 'resolution should reuse shared dropdown renderer');
  assert.match(block, /toggleFn:\s*'toggleResolutionFilter'/, 'resolution should use standard dropdown toggle');
  assert.match(block, /clearFn:\s*'clearResolutionFilter'/, 'resolution should use standard dropdown clear');
  assert.match(block, /onToggleExclude:\s*'toggleResolutionExclude'/, 'resolution should expose include\/exclude toggle');
  assert.match(block, /getFilterDisplayValue\(k\)/, 'resolution should display a localized none value for missing metadata via centralized mapper');
  assert.doesNotMatch(block, /provider-pill/, 'resolution should no longer render legacy pill markup');
});

test('renderFolderFilter uses shared dropdown with include/exclude toggles', () => {
  const block = functionBlock(appSource, 'renderFolderFilter', 'qualityRangeLabel');
  assert.match(block, /renderFilterDropdown\(/, 'folders should reuse shared dropdown renderer');
  assert.match(block, /toggleFn:\s*'toggleFolderFilter'/, 'folders should use standard dropdown toggle');
  assert.match(block, /clearFn:\s*'clearFolderFilter'/, 'folders should use standard dropdown clear');
  assert.match(block, /onToggleExclude:\s*'toggleFolderExclude'/, 'folders should expose include\/exclude toggle');
  assert.match(block, /baseItems\('folder'\)/, 'folder counts should be scoped through shared baseItems logic');
});

test('stats charts expose clickable filter mappings through a central callback', () => {
  assert.match(statsSource, /data-stats-filter-kind/, 'stats charts should annotate clickable values with filter kind');
  assert.match(statsSource, /applyStatsFilter\(kind, value/, 'stats click handler should delegate to injected filter applier');
  assert.match(statsSource, /filterKind:\s*'folder'/, 'category stats should map to folder filter');
  assert.match(statsSource, /filterKind:\s*'genre'/, 'genre stats should map to genre filter');
  assert.match(statsSource, /filterKind:\s*'provider'/, 'provider stats should map to provider filter');
  assert.match(statsSource, /filterKind:\s*'resolution'/, 'resolution stats should map to resolution filter');
  assert.match(statsSource, /filterKind:\s*'codec'/, 'video codec stats should map to codec filter');
  assert.match(statsSource, /filterKind:\s*'audioCodec'/, 'audio codec stats should map to audio codec filter');
  assert.match(statsSource, /filterKind:\s*'audioLanguage'/, 'audio language stats should map to audio language filter');
  assert.match(statsSource, /filterKind:\s*'audioChannels'/, 'audio channels stats should map to audio channels filter');
  assert.match(statsSource, /statsFilterAttrs\('scoreRange'/, 'quality stats should map to score range filter');
  assert.match(statsSource, /key === STATS_GENRE_OTHERS_KEY/, 'genre Others bucket should stay non-clickable');
  assert.match(statsSource, /key === getDep\('PROVIDER_OTHERS_KEY'\)/, 'provider Others bucket should stay non-clickable');
});

test('stats filter applier toggles graph values in include mode only', () => {
  const block = functionBlock(appSource, 'applyStatsFilter', 'toggleTechnicalFilters');
  const toggleBlock = functionBlock(appSource, 'applyStatsSetToggle', 'applyStatsFilter');
  assert.match(toggleBlock, /!isExcludeMode && activeSet\.has\(key\)/, 'second include click should detect an already selected value');
  assert.match(toggleBlock, /activeSet\.delete\(key\)/, 'second include click should remove only the selected value');
  assert.match(toggleBlock, /activeSet\.add\(key\)/, 'first click or exclude-mode click should add selected value');
  assert.match(block, /applyStatsSetToggle\(activeResolutions, key, resolutionExclude\)/, 'resolution clicks should toggle selected value');
  assert.match(block, /applyStatsSetToggle\(activeCodecs, key, videoCodecExclude\)/, 'video codec clicks should toggle selected value');
  assert.match(block, /applyStatsSetToggle\(activeAudioCodecs, key, audioCodecExclude\)/, 'audio codec clicks should toggle selected value');
  assert.match(block, /applyStatsSetToggle\(activeGenres, key, genreExclude\)/, 'genre clicks should toggle selected value');
  assert.match(block, /applyStatsSetToggle\(activeProviders, _canonicalProviderFilterKey\(key\) \|\| key, providerExclude\)/, 'provider clicks should toggle canonical provider value');
  assert.match(block, /applyStatsSetToggle\(activeAudioChannels, key, audioChannelsExclude\)/, 'audio channel clicks should toggle selected value');
  assert.match(block, /applyStatsSetToggle\(activeAudioLanguages, canonicalAudioLanguageFilterKey\(key\) \|\| key, audioLanguageExclude\)/, 'audio language clicks should toggle canonical value');
  assert.match(block, /folderExclude = false;/, 'folder clicks should force include mode');
  assert.match(block, /providerExclude = false;/, 'provider clicks should force include mode');
  assert.match(block, /isActiveIncludeRange/, 'score range clicks should detect an already active include range');
  assert.match(block, /scoreMin = 0;/, 'second score range click should reset only the score filter');
});

test('loadLibrary resolves score feature from runtime config only', () => {
  const block = functionBlock(appSource, 'loadLibrary', '_isFolderEnabled');
  assert.match(block, /enableScore = resolveScoreEnabled\(\);/, 'loadLibrary should resolve score from centralized config-driven helper');
  assert.doesNotMatch(block, /data\.meta/, 'loadLibrary should not depend on library meta payload');
  assert.doesNotMatch(block, /data\.config/, 'loadLibrary should not depend on embedded config payload');
});

test('loadLibrary restores active tab only after data is loaded', () => {
  const block = functionBlock(appSource, 'loadLibrary', '_isFolderEnabled');
  assert.match(block, /window\.MMLState\.isLoaded\s*=\s*true;/, 'loadLibrary should mark state as loaded before tab switch');
  assert.match(block, /switchTab\(currentTab\);/, 'loadLibrary should re-render the active tab after loading data');
});

test('loadLibrary loads from SQLite API and treats empty library as a first-run state', () => {
  const block = functionBlock(appSource, 'loadLibrary', '_isFolderEnabled');
  assert.match(block, /const lib = await _fetchLibraryWithRetry\(\);/, 'loadLibrary should fetch library data through API retry helper');
  assert.match(appSource, /const libraryUrl = '\/api\/library\?availability='/, 'library fetch helper should include availability param');
  assert.match(appSource, /Date\.now\(\)/, 'library fetch helper should include cache-busting timestamp');
  assert.doesNotMatch(appSource, /\/library\.json/, 'frontend should not request legacy runtime library.json');
  assert.match(block, /finishWithEmptyLibrary\(\);/, 'loadLibrary should provide a non-error empty-library fallback when onboarding is complete');
  assert.match(block, /finishWithOnboarding\(\);/, 'loadLibrary should keep onboarding flow when onboarding is still required');
});

test('loadLibrary restores persisted activeAvailability before the first fetch', () => {
  // The fix: activeAvailability must be read from localStorage BEFORE _fetchLibraryWithRetry()
  // so the initial API request uses the correct availability value, not the default 'available'.
  const block = functionBlock(appSource, 'loadLibrary', '_isFolderEnabled');

  // 1. The early restore must appear in loadLibrary and apply activeAvailability
  assert.match(block, /localStorage\.getItem\('mediaState'\)/,
    'loadLibrary must read mediaState from localStorage before fetching');
  assert.match(block, /activeAvailability\s*=\s*_ps\.activeAvailability/,
    'loadLibrary must apply persisted activeAvailability before the fetch');

  // 2. The whitelist validation must be present (no invalid values accepted)
  assert.match(block, /\['available',\s*'absent',\s*'all'\]\.includes/,
    'loadLibrary must validate persisted activeAvailability against the allowed set');

  // 3. Early restore must appear BEFORE _fetchLibraryWithRetry (sequential regex match)
  assert.match(block, /localStorage\.getItem\('mediaState'\)[\s\S]*_fetchLibraryWithRetry\(\)/,
    'Persisted activeAvailability must be restored BEFORE _fetchLibraryWithRetry() is called');

  // 4. restoreState() (full restore, for filter UI) must still appear in the overall function
  assert.match(appSource, /function loadLibrary[\s\S]*?restoreState\(\)[\s\S]*?function _isFolderEnabled/,
    'Full restoreState() must still run inside loadLibrary (it renders filter UI after data is loaded)');
});

test('user-facing scan copy describes one dynamic phase pipeline', () => {
  const publicCopy = [
    readmeSource,
    docsFrSource,
    docsEnSource,
    JSON.stringify(frI18n),
    JSON.stringify(enI18n),
  ].join('\n');
  assert.match(readmeSource, /pipeline de scan dynamique/i, 'README FR should describe the dynamic scan pipeline');
  assert.match(readmeSource, /dynamic scan pipeline/i, 'README EN should describe the dynamic scan pipeline');
  assert.match(docsFrSource, /Pipeline de scan dynamique/, 'French docs should name the dynamic scan pipeline');
  assert.match(docsEnSource, /Dynamic scan pipeline/, 'English docs should name the dynamic scan pipeline');
  assert.doesNotMatch(publicCopy, /scan rapide|\bscan complet\b|quick scan|\bfull scan\b|modes de scan|scan modes/i, 'public copy should not describe quick/full scan modes');
  assert.doesNotMatch(publicCopy, /mode_quick|mode_full|scan_quick_desc|scan_full_desc/, 'i18n should not keep obsolete scan-mode keys');
});

test('loadSettings score toggle reflects effective runtime score state', () => {
  const block = functionBlock(settingsSource, 'loadSettings', 'toggleJsrFields');
  assert.match(block, /_rw\('cfgEnableScore', isScoreEnabled\(\)\);/, 'settings score checkbox should mirror effective score state');
  assert.doesNotMatch(block, /_rw\('cfgEnableScore', sys\.enable_score === true\);/, 'settings score checkbox should not depend on strict config boolean only');
});

test('settings exposes media probe toggle without using probe output as UI data', () => {
  assert.match(indexSource, /id="cfgMediaProbeEnabled"/, 'settings should expose the ffprobe analysis toggle');
  assert.match(indexSource, /settings\.system\.media_probe_enabled/, 'settings should use i18n for the media probe label');
  assert.equal(frI18n.settings.system.media_probe_enabled, 'Analyse technique ffprobe');
  assert.equal(frI18n.settings.system.media_probe_enabled_hint, 'Enrichit la bibliothèque avec les données techniques extraites par ffprobe.');
  assert.equal(enI18n.settings.system.media_probe_enabled, 'ffprobe technical analysis');
  assert.equal(enI18n.settings.system.media_probe_enabled_hint, 'Enriches the library with technical data extracted by ffprobe.');

  const loadBlock = functionBlock(settingsSource, 'loadSettings', 'saveSettings');
  assert.match(loadBlock, /_rw\('cfgMediaProbeEnabled', appConfig\.media_probe\?\.enabled === true\);/, 'loadSettings should default missing media_probe config to disabled');

  const saveBlock = functionBlock(settingsSource, 'saveSettingsAndClose', 'onFolderTypeChange');
  assert.match(saveBlock, /const mediaProbeEnabled = get\('cfgMediaProbeEnabled'\);/, 'settings save should read the media probe toggle');
  assert.match(saveBlock, /partial\.media_probe = \{[\s\S]*enabled: mediaProbeEnabled === true,[\s\S]*mode: 'compare'[\s\S]*workers: currentMediaProbe\.workers \|\| 4,[\s\S]*cache_enabled: currentMediaProbe\.cache_enabled !== false[\s\S]*\};/, 'settings save should persist compare mode and preserve backend performance defaults');
  assert.doesNotMatch(saveBlock, /library_probe\.json/, 'settings save should not reference probe output');
  assert.doesNotMatch(appSource + settingsSource + statsSource, /fetch\([^)]*library_probe\.json|\/data\/library_probe\.json/, 'UI should not fetch or display library_probe.json');
});

test('auth password is configured through onboarding/settings and never via environment docs', () => {
  assert.match(indexSource, /id="cfgAuthBlock"[\s\S]*data-i18n="settings\.auth\.block_title"/, 'settings should expose an auth section');
  assert.match(appCss, /#cfgAuthBlock[^{]*\{[^}]*border-top/, 'settings auth section should be visually separated via CSS border-top (extracted from inline in phase B1)');
  assert.doesNotMatch(indexSource, /data-target="settingsAuthBody"|id="settingsAuthBody"/, 'settings auth section should not be collapsible');
  assert.match(indexSource, /id="cfgAuthEnabled"/, 'settings should expose an auth enable toggle');
  assert.match(indexSource, /id="cfgAuthPassword"/, 'settings should expose a password change input');
  assert.match(indexSource, /id="cfgAuthConfirm"/, 'settings should expose password confirmation');
  assert.doesNotMatch(indexSource, /cfgAuthChangeBtn|cfgAuthDisableBtn|changeAuthPasswordFromSettings|disableAuthFromSettings/, 'settings auth should use the global save button only');
  assert.equal(frI18n.onboarding.step_auth_title, 'Authentification');
  assert.equal(enI18n.onboarding.step_auth_title, 'Authentication');
  assert.equal(frI18n.settings.auth.status_enabled, 'Authentification activée');
  assert.equal(enI18n.settings.auth.status_enabled, 'Authentication enabled');

  const loadBlock = functionBlock(settingsSource, 'loadSettings', 'saveSettings');
  assert.match(loadBlock, /_rw\('cfgAuthEnabled', _isAuthEnabled\(\)\);/, 'settings should read auth enabled state without a hash');
  assert.match(loadBlock, /_rw\('cfgAuthPassword', ''\);/, 'settings should never prefill auth password');
  assert.match(loadBlock, /_rw\('cfgAuthConfirm', ''\);/, 'settings should never prefill auth confirmation');

  const settingsSyncBlock = functionBlock(settingsSource, 'syncSettingsAuthPasswordState', 'syncRecommendationsToggle');
  assert.match(settingsSyncBlock, /fields\.style\.display = enabled \? '' : 'none';/, 'settings auth fields/rules should hide when toggle is off');
  assert.match(settingsSyncBlock, /rules\.innerHTML = enabled \? _renderAuthRuleList\(validation\) : '';/, 'settings auth rules should hide when toggle is off');

  const saveBlock = functionBlock(settingsSource, 'saveSettingsAndClose', 'onFolderTypeChange');
  assert.match(saveBlock, /partial\.auth = \{ enabled: false \};/, 'global settings save should disable auth when toggle is off');
  assert.match(saveBlock, /const validation = _authPasswordValidation\(authPassword, authConfirm\);/, 'global settings save should validate auth password');
  assert.match(saveBlock, /partial\.auth = \{ enabled: true, password: authPassword, password_confirm: authConfirm \};/, 'global settings save should persist valid auth password');
  assert.doesNotMatch(saveBlock, /auth_password_hash/, 'settings save must not know about auth hashes');

  const authRulesBlock = functionBlock(settingsSource, '_authPasswordRules', '_authPasswordValidation');
  assert.match(authRulesBlock, /length: value\.length >= 25/, 'frontend auth validation should require 25 characters');
  assert.match(authRulesBlock, /lowercase:[\s\S]*>= 2/, 'frontend auth validation should require 2 lowercase letters');
  assert.match(authRulesBlock, /uppercase:[\s\S]*>= 2/, 'frontend auth validation should require 2 uppercase letters');
  assert.match(authRulesBlock, /digits:[\s\S]*>= 2/, 'frontend auth validation should require 2 digits');
  assert.match(authRulesBlock, /special:[\s\S]*>= 2/, 'frontend auth validation should require 2 special characters');

  const authStepBlock = functionBlock(settingsSource, '_onbStep4HTML', '_onbStep5HTML');
  assert.match(authStepBlock, /id="onbAuthEnabled"/, 'onboarding auth should be controlled by a toggle');
  assert.doesNotMatch(authStepBlock, /onchange=/, 'onboarding auth toggle must not use an inline handler (CSP)');
  assert.match(eventsSource, /onbAuthEnabled[\s\S]*_onbAuthToggle/, 'onboarding auth toggle must be bound in events.js');
  assert.match(authStepBlock, /id="onbAuthFields"/, 'onboarding auth fields should always be rendered');
  assert.doesNotMatch(authStepBlock, /display:none/, 'onboarding auth fields should remain visible when auth starts disabled');
  assert.match(authStepBlock, /const dis = _onbAuth\.enabled \? '' : ' disabled';/, 'onboarding auth fields should start disabled when auth is off');
  assert.match(authStepBlock, /const secondaryState = _onbAuth\.enabled \? '' : ' is-disabled';/, 'onboarding auth secondary content should start muted when auth is off');
  assert.match(authStepBlock, /id="onbAuthDescription" class="onboarding-secondary'\+secondaryState\+' onb-step-desc"/, 'onboarding auth description should use the secondary disabled state');
  assert.match(authStepBlock, /id="onbAuthFields" class="onboarding-secondary'\+secondaryState\+'"/, 'onboarding auth fields and rules should use the secondary disabled state');
  assert.match(authStepBlock, /id="onbAuthRules"/, 'onboarding auth should show per-rule validation feedback');
  assert.match(appCss, /\.onboarding-secondary\.is-disabled\{opacity:\.45\}/, 'onboarding should centralize disabled secondary content opacity in CSS');

  const authToggleBlock = functionBlock(settingsSource, '_onbAuthToggle', '_onbAuthPasswordInput');
  assert.match(authToggleBlock, /el\.disabled = !_onbAuth\.enabled;/, 'onboarding auth toggle should enable password fields only when auth is on');
  assert.match(authToggleBlock, /classList\.toggle\('is-disabled', !_onbAuth\.enabled\)/, 'onboarding auth toggle should visually update secondary content without a rerender');
  assert.doesNotMatch(authToggleBlock, /style\.opacity/, 'onboarding auth dynamic disabled state should use CSS classes, not inline opacity');

  const authInputBlock = functionBlock(settingsSource, '_onbAuthPasswordInput', '_onbValidateAuth');
  assert.match(authInputBlock, /if \(toggle && \(password \|\| confirm\)\)[\s\S]*toggle\.checked = true;/, 'typing a password should auto-enable the auth toggle');

  const validateBlock = functionBlock(settingsSource, '_onbValidateAuth', 'onbTestJsr');
  assert.match(validateBlock, /if \(!_onbAuth\.enabled\)[\s\S]*next\.disabled = true/, 'auth disabled should keep Next disabled');
  assert.match(validateBlock, /next\.disabled = !validation\.valid/, 'auth enabled should allow Next only when password validation passes');

  const onbNextBlock = functionBlock(settingsSource, 'onbNext', 'onbPrev');
  assert.match(onbNextBlock, /await saveConfig\(\{ auth: \{ enabled: true, password: _onbAuth\.password, password_confirm: _onbAuth\.confirm \} \}\);/, 'onboarding Next should persist auth before summary');
  assert.match(onbNextBlock, /_onbAuth = \{ enabled: true, password: '', confirm: '', saved: true \};/, 'onboarding should clear password fields after auth save');

  const onboardingSaveBlock = functionBlock(settingsSource, 'onbLaunchScan');
  assert.match(settingsSource, /\{ id: 'auth', step: 4,[\s\S]*render: \(\) => _onbStep4HTML\(\) \}/, 'onboarding should insert auth before summary');
  assert.match(onboardingSaveBlock, /!\_onbAuth\.saved[\s\S]*auth:[\s\S]*password: _onbAuth\.password[\s\S]*password_confirm: _onbAuth\.confirm/, 'onboarding launch should not resend password after auth was already saved');
  assert.doesNotMatch(scannerSource, /APP_PASSWORD/, 'backend runtime should not read APP_PASSWORD');
  assert.doesNotMatch(composeSource + readmeSource + docsFrSource + docsEnSource, /APP_PASSWORD/, 'compose/docs should not document APP_PASSWORD');
});

test('onboarding navigation is driven by one deterministic step flow', () => {
  assert.match(settingsSource, /const _ONBOARDING_STEPS = \[[\s\S]*id: 'welcome'[\s\S]*id: 'folders'[\s\S]*id: 'seerr'[\s\S]*id: 'features'[\s\S]*id: 'auth'[\s\S]*id: 'scan'[\s\S]*\];/, 'onboarding should declare a single ordered step list');
  assert.match(settingsSource, /function _onbFlow\(\)[\s\S]*_ONBOARDING_STEPS\.filter/, 'onboarding should compute visible flow from the shared step list');
  const renderBlock = functionBlock(settingsSource, '_onbRender', '_onbStep0HTML');
  assert.match(renderBlock, /const current = _onbCurrentStep\(\);/, 'render should use the centralized current step');
  assert.match(renderBlock, /const flow = _onbFlow\(\);/, 'render/progress should use the computed flow');
  assert.match(renderBlock, /panel\.innerHTML = current\.render\(\);/, 'render should not branch on hardcoded step numbers');
  assert.doesNotMatch(renderBlock, /_onbStep === [1-5]|_onbStep <|_onbStep\+\+|_onbStep--/, 'render should avoid fixed numeric navigation rules');
  const nextBlock = functionBlock(settingsSource, 'onbNext', 'onbPrev');
  assert.match(nextBlock, /const current = _onbCurrentStep\(\);/, 'Next should use the current step id');
  assert.match(nextBlock, /_onbMove\(1\);/, 'Next should advance through the shared flow');
  assert.doesNotMatch(nextBlock, /_onbStep\+\+|_onbStep < 5|_onbStep === [1-5]/, 'Next should not use hardcoded numeric jumps');
  const prevBlock = functionBlock(settingsSource, 'onbPrev', 'onbSkip');
  assert.match(prevBlock, /_onbMove\(-1\);/, 'Previous should go backward through the shared flow');
  assert.doesNotMatch(prevBlock, /_onbStep--|_onbStep >=/, 'Previous should not use hardcoded numeric jumps');
  const skipBlock = functionBlock(settingsSource, 'onbSkip', 'onbLaunchScan');
  assert.match(skipBlock, /_onbSkipCurrentStep\(\);/, 'Skip should remove the skipped step from the shared flow');
  assert.doesNotMatch(skipBlock, /_onbStep = [0-9]/, 'Skip should not jump to hardcoded step numbers');
});

test('onboarding features and initial scan access match dynamic pipeline', () => {
  const featuresBlock = functionBlock(settingsSource, '_onbStep3HTML', '_onbStep4HTML');
  ['onbSynopsisEnabled', 'onbMediaProbeEnabled', 'onbScoreEnabled', 'onbRecommendationsEnabled'].forEach((id) => {
    assert.match(featuresBlock, new RegExp(`id="${id}"`), `onboarding should render ${id}`);
  });
  assert.doesNotMatch(featuresBlock, /id="onbInventoryEnabled"/, 'inventory toggle removed from onboarding');
  const captureBlock = functionBlock(settingsSource, '_captureOnbFeatures', '_onbFeaturesToggle');
  assert.match(captureBlock, /recommendationsEnabled = scoreEnabled && recommendationsInput\?\.checked === true/, 'recommendations should depend on score in onboarding state');
  const toggleBlock = functionBlock(settingsSource, '_onbFeaturesToggle', '_captureOnbAuth');
  assert.match(toggleBlock, /rec\.disabled = !_onbFeatures\.scoreEnabled;/, 'recommendations toggle should be disabled when score is off');
  assert.match(toggleBlock, /rec\.checked = false;/, 'recommendations toggle should be cleared when score is off');
  assert.match(featuresBlock, /id="onbRecommendationsLabel" style="'\+recDisabledStyle\+'"/, 'recommendations label should expose its disabled style for dynamic updates');
  assert.match(toggleBlock, /recLabel\.style\.opacity = _onbFeatures\.scoreEnabled \? '' : '\.45';/, 'recommendations label should visually re-enable when score is toggled on');
  const launchBlock = functionBlock(settingsSource, 'onbLaunchScan');
  assert.match(launchBlock, /recommendations: \{ enabled: _onbFeatures\.scoreEnabled && _onbFeatures\.recommendationsEnabled \}/, 'onboarding should persist recommendations only when score is enabled');
  assert.match(launchBlock, /media_probe:[\s\S]*enabled: _onbFeatures\.mediaProbeEnabled/, 'onboarding should persist ffprobe feature choice');
  assert.match(launchBlock, /ui: \{ theme: _onbTheme, synopsis_on_hover: _onbFeatures\.synopsisEnabled \}/, 'onboarding should persist synopsis feature choice');
  assert.match(launchBlock, /initial_library_ready === true \|\| d\.status === 'done'/, 'onboarding should unlock UI after phase 1 readiness');
  assert.match(launchBlock, /onboarding\.initial_ready/, 'onboarding should explain background phases after phase 1');
});

test('frontend does not expose or persist library root path settings', () => {
  assert.doesNotMatch(indexSource, /cfgLibraryPath/, 'settings UI should not render a library root path field');
  assert.doesNotMatch(indexSource, /settings\.library\.path/, 'library path i18n key should not be referenced by settings UI');
  assert.doesNotMatch(settingsSource, /cfgLibraryPath|libraryPathLabel|library_path/, 'settings logic should not read or write library root path state');
  assert.doesNotMatch(appSource, /libraryPathLabel|data\.library_path|brandSub.*library/i, 'app shell should not display library root path from library.json');
  assert.equal(enI18n.settings.library.path, undefined, 'English library path label should be removed');
  assert.equal(frI18n.settings.library.path, undefined, 'French library path label should be removed');
});

test('recommendations feature is gated by score and avoids fetch when disabled', () => {
  assert.match(indexSource, /id="navRecommendations"[\s\S]*display:none/, 'recommendations desktop nav should start hidden');
  assert.match(indexSource, /id="mnavRecommendations"[\s\S]*display:none/, 'recommendations mobile nav should start hidden');
  assert.match(indexSource, /id="cfgEnableRecommendations"/, 'settings should expose a recommendations toggle');
  const resolveBlock = functionBlock(appSource, 'resolveRecommendationsEnabled', 'isRecommendationsEnabled');
  assert.match(resolveBlock, /isScoreEnabled\(\) && appConfig\?\.recommendations\?\.enabled === true/, 'recommendations should require score enabled');
  assert.match(appSource, /async function loadRecommendations\(\)[\s\S]*if \(!isRecommendationsEnabled\(\)\)/, 'recommendations fetch should be skipped when feature is disabled');
  assert.match(appSource, /fetch\('\/api\/recommendations\?_=' \+ Date\.now\(\)\)/, 'recommendations should load from dedicated API');
  assert.match(appSource, /enabled: doc\?\.enabled !== false/, 'recommendations should accept API payloads with enabled state');
  assert.match(appSource, /if \(doc\?\.enabled === false\)[\s\S]*applyRecommendationsFeatureVisibility\(\);/, 'recommendations API disabled state should hide the feature cleanly');
  const settingsBlock = functionBlock(settingsSource, 'syncRecommendationsToggle', 'loadSettings');
  assert.match(settingsBlock, /recEl\.disabled = !scoreEnabled;/, 'settings recommendations toggle should be disabled when score is off');
  assert.match(settingsBlock, /if \(!scoreEnabled\) recEl\.checked = false;/, 'settings should clear recommendations when score is off');
});

test('recommendations load lazily after initial library render', () => {
  assert.match(appSource, /let recommendationsLoadPromise = null;/, 'recommendations should guard concurrent lazy loads');
  const loadLibraryBlock = functionBlock(appSource, 'loadLibrary', '_isFolderEnabled');
  assert.match(loadLibraryBlock, /if \(currentTab === 'recommendations'\) await ensureRecommendationsLoaded\(\);/, 'initial load should fetch recommendations only when restoring recommendations tab');
  assert.doesNotMatch(loadLibraryBlock, /await loadRecommendations\(\);/, 'initial library load should not always fetch recommendations');
  const switchBlock = functionBlock(appSource, 'switchTab', 'render');
  assert.match(switchBlock, /ensureRecommendationsLoaded\(\)\.then/, 'opening recommendations should trigger lazy loading');
  assert.match(switchBlock, /library\.loading/, 'lazy recommendations load should render a loading state');
});

test('library perf diagnostics and search debounce are debug-gated', () => {
  assert.match(appSource, /function isPerfDebugEnabled\(\)/, 'frontend perf logging should be explicitly gated');
  assert.match(appSource, /localStorage\.getItem\('mml_debug_perf'\) === '1'/, 'perf logs should be opt-in through localStorage');
  assert.match(appSource, /function scheduleSearchFilter\(\)[\s\S]*setTimeout\(\(\) => \{[\s\S]*onFilter\(\);[\s\S]*\}, 120\)/, 'search should debounce expensive filtering and rendering');
  assert.match(appSource, /logPerf\('library fetch'/, 'library fetch should expose debug timing');
  assert.match(appSource, /logPerf\('renderLibrary'/, 'library render should expose debug timing');
  assert.match(scannerSource, /\[perf\] \/api\/library cache=hit/, 'backend should expose debug cache timing for library API');
  assert.match(scannerSource, /\[perf\] endpoint=%s status=%s bytes=%s json_ms=%.1f duration_ms=%.1f/, 'backend should expose debug endpoint timing and payload size');
});

test('recommendations page joins recommendations to filtered library items', () => {
  const visibleBlock = functionBlock(appSource, 'visibleRecommendations', 'recMedia');
  assert.match(visibleBlock, /const mediaById = new Map\(allItems\.map/, 'recommendations should join by library item id');
  assert.match(visibleBlock, /const visibleMediaIds = new Set\(filterItems\(\)\.map/, 'recommendations should respect sidebar filters');
  assert.match(visibleBlock, /recommendationTypeFilters\.size/, 'recommendations should support local type filters');
  assert.match(visibleBlock, /recommendationPriorityFilters\.size/, 'recommendations should support local priority filters');
  const summaryBlock = functionBlock(appSource, 'recommendationSummaryItems', 'syncRecommendationSummaryStats');
  assert.match(summaryBlock, /visibleRecommendations\(\)\.map/, 'recommendations summary media should derive from visible recommendations');
  assert.match(summaryBlock, /filterItems\(\)\.filter/, 'recommendations summary media should preserve sidebar filtering');
  const syncBlock = functionBlock(appSource, 'syncRecommendationSummaryStats', 'recMedia');
  assert.match(syncBlock, /hasRecommendationContentFilters\(\) \? recommendationSummaryItems\(\) : filterItems\(\)/, 'recommendations page should update sidebar stats from recommendation media when local filters are active');
  assert.match(syncBlock, /syncRecommendationStatsSummary/, 'stats recommendations should be able to sync the global summary');
  assert.match(appSource, /toggleRecommendationTypeFilter[\s\S]*syncRecommendationSummaryStats\(\)/, 'type filter toggles should refresh sidebar stats');
  assert.match(appSource, /toggleRecommendationPriorityFilter[\s\S]*syncRecommendationSummaryStats\(\)/, 'priority filter toggles should refresh sidebar stats');
  const renderBlock = functionBlock(appSource, 'renderRecommendationsPanel', 'switchTab');
  assert.match(renderBlock, /recommendations\.empty_run_scan/, 'recommendations should render empty scan state');
  assert.match(renderBlock, /recommendations\.empty_filters/, 'recommendations should render empty filtered state');
  assert.match(renderBlock, /recommendations\.empty_error/, 'recommendations should render API error state');
  assert.match(renderBlock, /rec-filter-group/, 'recommendations local filters should be visually split into groups');
  assert.match(renderBlock, /class="rec-kpis stats-bar"/, 'recommendations KPIs should reuse the quick stats bar structure');
  assert.match(renderBlock, /class="rec-kpi stat"[\s\S]*class="rec-kpi-value stat-val"[\s\S]*class="rec-kpi-label stat-label"/, 'recommendations KPI cards should reuse stat card classes');
  assert.match(renderBlock, /recSortControls\(\)/, 'recommendations sort controls should render with local filters');
  assert.match(appSource, /recommendationSort = \{ key: 'priority', dir: 'desc' \}/, 'recommendations default sort should be priority descending');
  assert.match(appSource, /if \(cmp !== 0\) return cmp \* dir;[\s\S]*return recMediaTitle\(a, ma\)\.localeCompare/, 'recommendations sort should use title ascending as secondary sort');
  assert.match(appSource, /priority:desc[\s\S]*title:asc[\s\S]*resolution:asc/, 'recommendations sort select should include direction variants directly');
  assert.doesNotMatch(appSource, /toggleRecommendationSortDir/, 'recommendations should not render a separate sort direction toggle');
  assert.doesNotMatch(renderBlock, /recSortHeader\(/, 'recommendations table headers should not own sorting');
  assert.match(renderBlock, /rec-filter-priority[\s\S]*rec-filter-type[\s\S]*recSortControls\(\)/, 'recommendations filters should render priority, type, then sort');
  assert.match(appSource, /function recMobileMeta\(media, fields\)/, 'recommendations should build compact mobile metadata rows');
  assert.match(renderBlock, /const cards = sortedRecs\.map/, 'recommendations should render mobile cards from the same sorted recommendations');
  assert.match(renderBlock, /class="rec-card"[\s\S]*rec-card-badges[\s\S]*rec-card-title[\s\S]*rec-card-meta[\s\S]*rec-card-text[\s\S]*rec-card-action/, 'mobile recommendation cards should include badges, media metadata, message, and action');
  assert.match(renderBlock, /'<div class="rec-card-list">'\+cards\+'<\/div><\/div>'/, 'mobile recommendation cards should be rendered alongside the desktop table');
  assert.match(appSource, /function exportRecommendationsCSV\(\)[\s\S]*visibleRecommendations\(\)/, 'recommendations CSV export should use only visible recommendations');
  assert.match(appSource, /'subtitle_languages'[\s\S]*'message'[\s\S]*'action'/, 'recommendations CSV should export one localized message/action pair');
  assert.doesNotMatch(appSource, /'message_fr'|'message_en'|'action_fr'|'action_en'/, 'recommendations CSV should not export both languages');
  assert.match(appSource, /csvC\(recText\(rec\.message\)\)[\s\S]*csvC\(recText\(rec\.suggested_action\)\)/, 'recommendations CSV should use the current UI language fallback');
  assert.match(indexSource, /id="recommendationsControls"[\s\S]*id="exportRecCsvBtn"[\s\S]*<svg/, 'recommendations CSV button should use the tab-bar export control with download icon');
  assert.match(eventsSource, /exportRecCsvBtn[\s\S]*exportRecommendationsCSV/, 'recommendations CSV button must be bound in events.js');
  assert.match(renderBlock, /recText\(rec\.message\)/, 'recommendations should use localized message fallback');
});

test('score settings tab loads schema dynamically from dedicated API', () => {
  assert.match(settingsSource, /async function loadScoreSettings\(\)/, 'loadScoreSettings should be defined');
  assert.match(settingsSource, /fetch\('\/api\/settings\/score'\)/, 'score settings should be fetched from dedicated score API');
  assert.match(settingsSource, /_scoreSettingsDraft = _cloneJson\(_scoreSettingsMeta\.effective \|\| \{\}\);/, 'score settings should render from effective backend payload');
});

test('score settings save/reset call score-only endpoints', () => {
  assert.match(settingsSource, /async function _persistScoreSettings\(\)/, 'global score persistence helper should be defined');
  assert.match(settingsSource, /fetch\('\/api\/settings\/score', \{[\s\S]*method: 'PUT'/, 'score save should use PUT score endpoint');
  assert.match(settingsSource, /async function resetScoreSettings\(\)/, 'resetScoreSettings should be defined');
  assert.match(settingsSource, /fetch\('\/api\/settings\/score\/reset', \{[\s\S]*method: 'POST'/, 'score reset should use POST endpoint');
});

test('score tab uses global settings save and no dedicated score save button', () => {
  assert.match(settingsSource, /_isScoreTabActive\(\)/, 'settings should detect active score tab');
  assert.match(settingsSource, /await _persistScoreSettings\(\);/, 'global save should persist score configuration from score tab');
  assert.doesNotMatch(settingsSource, /window\.saveScoreSettings\s*=/, 'legacy dedicated score save export should be removed');
});

test('score settings use shared collapsible style and dynamic label fallback', () => {
  assert.match(settingsSource, /function _scoreLabel\(/, 'score label resolver should exist');
  assert.match(settingsSource, /settings\.score\.labels\./, 'score label resolver should use i18n mappings');
  assert.match(settingsSource, /function _humanizeScoreKey\(/, 'score label resolver should support humanized fallback');
  assert.match(settingsSource, /class=\"settings-collapsible\"/, 'score sections should reuse shared settings collapsible style');
});

test('score settings do not render a penalties section anymore', () => {
  assert.doesNotMatch(settingsSource, /function _renderScorePenalties\(/, 'penalties renderer should be removed');
  assert.match(settingsSource, /if \(key === 'weights' \|\| key === 'penalties' \|\| key === 'max_score'\) return;/, 'legacy penalties/max_score keys should be ignored when rendering sections');
});

test('score weights renderer outputs dedicated grid container', () => {
  const block = functionBlock(settingsSource, '_renderScoreWeights', '_scoreSectionHelp');
  assert.match(block, /class=\"score-weights-grid\"/, 'weights block should render a dedicated grid container');
  assert.match(block, /settings\.score\.summary_pattern/, 'weights block should render score summary line');
  assert.match(block, /score-validation-status/, 'weights block should render a validation status');
  assert.match(block, /score-weights-total[\s\S]*score-validation-status/s, 'validation status should render just below total in the weights card');
  assert.match(settingsSource, /const _WEIGHT_KEYS = \['video', 'audio', 'languages', 'size'\];/, 'weights should use canonical keys');
  assert.match(settingsSource, /function _sumCanonicalWeights\(/, 'weights total should be centralized with canonical keys');
});

test('score weights invalid state should not use top status banner', () => {
  const renderBlock = functionBlock(settingsSource, '_renderScoreSettings', '_refreshScoreWeightStatusOnly');
  const refreshMatch = settingsSource.match(/function _refreshScoreWeightStatusOnly\(\)[\s\S]*?async function loadScoreSettings\(\)/);
  const refreshBlock = refreshMatch ? refreshMatch[0] : '';
  assert.doesNotMatch(renderBlock, /_setScoreStatus\(_scoreT\('settings\.score\.invalid_total'/, 'weights validation should not be rendered in top score status banner');
  assert.ok(refreshBlock.length > 0, 'refresh weights block should be found');
  assert.doesNotMatch(refreshBlock, /_setScoreStatus\(_scoreT\('settings\.score\.invalid_total'/, 'live weights validation should stay inside weights card');
  assert.doesNotMatch(settingsSource, /Object\.values\(weights\)\.reduce/, 'weights total must not sum unknown extra keys');
});

test('score enabled toggle updates score tab immediately without modal reopen', () => {
  assert.match(settingsSource, /const _scoreEnableEl = document\.getElementById\('cfgEnableScore'\);/, 'settings should bind a change listener on cfgEnableScore');
  assert.match(settingsSource, /_scoreEnableEl\.addEventListener\('change', function \(\) \{[\s\S]*_renderScoreSettings\(\);/s, 'score toggle change should immediately rerender score tab');
  const switchStabBlock = functionBlock(settingsSource, 'switchStab', 'applySettingsMobileLayout');
  assert.match(switchStabBlock, /else _renderScoreSettings\(\);/, 'switching back to score tab should refresh according to current local toggle state');
});

test('score settings render guided help and size min\/max layout', () => {
  assert.match(settingsSource, /function _scoreSectionHelp\(/, 'score section help resolver should exist');
  assert.match(settingsSource, /score-section-help/, 'score sections should render short help text');
  assert.match(settingsSource, /function _renderSizeProfiles\(/, 'size section should use dedicated renderer');
  assert.match(settingsSource, /function _renderMinMaxRange\(/, 'size renderer should support min\/max range rows');
  assert.match(settingsSource, /settings\.score\.labels\.min_short/, 'min\/max labels should use i18n keys');
  assert.match(settingsSource, /sectionKey === 'video'/, 'video section should have dedicated rendering');
  assert.match(settingsSource, /score-nested-collapsible/, 'video sub-sections should reuse collapsible UI');
  assert.match(appCss, /\.score-size-layout\{display:grid;grid-template-columns:1fr;gap:10px\}/, 'size section should be single-column to avoid overlap');
});

test('settings trigger scan only when folders changed', () => {
  const shouldTriggerScanBlock = functionBlock(settingsSource, 'shouldTriggerScan', 'renderProviderToggles');
  assert.match(shouldTriggerScanBlock, /_foldersScanSignature\(oldConfig\?\.folders \|\| \[\]\)/, 'scan trigger helper should compare previous folder snapshot');
  assert.match(shouldTriggerScanBlock, /_foldersScanSignature\(newConfig\.folders\)/, 'scan trigger helper should compare new folder snapshot');
  assert.match(shouldTriggerScanBlock, /return prevSig !== nextSig;/, 'scan trigger helper should only trigger on actual folder diff');

  const saveSettingsBlock = functionBlock(settingsSource, 'saveSettingsAndClose', 'onFolderTypeChange');
  assert.match(saveSettingsBlock, /shouldTriggerScan\(\{ folders: _settingsFoldersSnapshot \}, \{ folders: folderUpdates \}\)/, 'settings save should compare folder edits against immutable snapshot');
});

test('settings save treats scan-skipped responses as successful saves', () => {
  const saveStart = appSource.indexOf('async function saveConfig(');
  const saveEnd = appSource.indexOf('\n  async function loadRecommendations(', saveStart);
  assert.notEqual(saveStart, -1, 'saveConfig should be defined');
  assert.notEqual(saveEnd, -1, 'loadRecommendations should follow saveConfig');
  const saveConfigBlock = appSource.slice(saveStart, saveEnd);
  assert.match(saveConfigBlock, /if \(!r\.ok\) throw new Error\('HTTP ' \+ r\.status\);/, 'config save should only fail on non-2xx HTTP responses');
  assert.doesNotMatch(saveConfigBlock, /scan_skipped|SCAN_RUNNING/, 'config save should not surface scan-skipped responses as errors');

  const scoreStart = settingsSource.indexOf('async function _persistScoreSettings(');
  const scoreEnd = settingsSource.indexOf('\n  async function resetScoreSettings(', scoreStart);
  assert.notEqual(scoreStart, -1, '_persistScoreSettings should be defined');
  assert.notEqual(scoreEnd, -1, 'resetScoreSettings should follow _persistScoreSettings');
  const scorePersistBlock = settingsSource.slice(scoreStart, scoreEnd);
  assert.match(scorePersistBlock, /if \(!res\.ok\) throw new Error/, 'score save should only fail on non-2xx HTTP before reading payload');
  assert.doesNotMatch(scorePersistBlock, /scan_skipped|SCAN_RUNNING/, 'score settings save should not show a special error for skipped post-save scans');
});

test('restoreState defers stats tab render until library load is complete', () => {
  const block = functionBlock(appSource, 'restoreState');
  assert.match(block, /currentTab = s\.currentTab;/, 'restoreState should persist desired tab');
  assert.doesNotMatch(block, /switchTab\(s\.currentTab\)/, 'restoreState should not render stats early before data load completion');
});

test('codec filters keep UNKNOWN distinct from missing metadata', () => {
  const canonicalBlock = functionBlock(appSource, 'canonicalFilterMissingKey', 'normalizeFilterValue');
  assert.match(canonicalBlock, /if \(key === FILTER_NONE_KEY\) return FILTER_NONE_KEY;/, 'missing key mapper should only collapse explicit none placeholder');
  assert.doesNotMatch(canonicalBlock, /UNKNOWN/, 'missing key mapper should not collapse UNKNOWN into none');

  const codecFilterBlock = functionBlock(appSource, 'renderCodecFilter', 'renderAudioCodecFilter');
  assert.match(codecFilterBlock, /k === 'UNKNOWN' \? t\('filters\.unknown'\) : getFilterDisplayValue\(k\)/, 'video codec filter should display UNKNOWN with a distinct label');

  const audioCodecBlock = functionBlock(appSource, 'getAudioCodecDisplay', 'getNormalizedVideoCodec');
  assert.match(audioCodecBlock, /if \(normalized === 'UNKNOWN'\) return t\('filters\.unknown'\);/, 'audio codec display should keep UNKNOWN distinct');
});

test('tile metadata ellipsis pill can shrink in compact rows', () => {
  assert.match(appCss, /\.tl-meta-row\.tl-meta-row-ellipsis \.tl-pill-ellipsis\{flex:1 1 auto;min-width:0\}/, 'ellipsis pill should be shrinkable to preserve other compact badges');
});

test('audio language simplified stats keep all categories without auto-grouping into others', () => {
  const statsPanelBlock = functionBlock(statsSource, 'buildStatsData', 'makePie');
  assert.match(statsPanelBlock, /hasData:\s*Object\.keys\(byAudioLangCount\)\.length > 0/, 'audio language chart should be based on all simplified categories');
  assert.match(statsPanelBlock, /entriesCount:\s*Object\.entries\(byAudioLangCount\)\.sort\(/, 'audio language counts should be passed through without threshold grouping');
  assert.match(statsPanelBlock, /entriesSize:\s*Object\.entries\(byAudioLangSize\)\.sort\(/, 'audio language sizes should be passed through without threshold grouping');
  assert.doesNotMatch(statsPanelBlock, /audioLangThreshold/, 'audio language chart should not apply a 1% threshold');
  assert.doesNotMatch(statsPanelBlock, /audioLangOthersCount|audioLangOthersSize/, 'audio language chart should not aggregate categories into an others bucket');
});

test('settings persist only providers visibility whitelist (no provider types)', () => {
  const saveSettingsBlock = functionBlock(settingsSource, 'saveSettingsAndClose', 'onFolderTypeChange');
  assert.match(saveSettingsBlock, /partial\.providers_visible = provVis;/, 'settings save should persist selected providers whitelist');
  assert.doesNotMatch(saveSettingsBlock, /providers_visible_types/, 'settings save should not persist provider type config');
});

test('stats providers rely on flat provider lists', () => {
  const buildStatsBlock = functionBlock(statsSource, 'buildStatsData', 'getScopedProviders');
  assert.match(buildStatsBlock, /getScopedProviders\(i\)/, 'stats should aggregate providers from selected provider types');
  assert.doesNotMatch(buildStatsBlock, /providers\.flatrate/, 'stats should not rely on flatrate-only provider extraction');
});

test('stats include genre and audio-channel aggregations from existing item fields', () => {
  const block = functionBlock(statsSource, 'buildStatsData', 'getScopedProviders');
  assert.match(block, /const byGenreCount = \{\};/, 'stats should aggregate genres from normalized genre arrays');
  assert.match(block, /entriesCount:\s*buildGenreTopEntries\(byGenreCount, items\)/, 'genre chart should compute top list in count mode');
  assert.match(block, /referenceCount:\s*items\.length/, 'genre chart percentages should use filtered item count as reference');
  assert.doesNotMatch(block, /entriesBySize/, 'genre chart should not keep size-based modes');
  assert.match(block, /const byAudioChannelsCount = \{\}, byAudioChannelsSize = \{\};/, 'stats should aggregate audio channels dynamically');
  // Normalizer is resolved once (const fnAudioCh = getDep(...)) then called per item
  assert.match(block, /getDep\('getNormalizedAudioChannels'\)/, 'audio channel stats should reuse normalized channel helper via getDep');
});

test('stats layout is organized into 3 subtabs and renders new genre/audio-channel charts', () => {
  const block = functionBlock(statsSource, 'buildStats', 'renderStatsPanel');
  assert.match(block, /id="statsSubtabs"/, 'stats should render a dedicated subtab switcher');
  assert.match(block, /data-stats-subtab="general"/, 'general subtab should be present');
  assert.match(block, /data-stats-subtab="technical"/, 'technical subtab should be present');
  assert.match(block, /data-stats-subtab="evolution"/, 'evolution subtab should be present');
  assert.match(block, /recommendationsAvailable \? '<button[\s\S]*data-stats-subtab="recommendations"/, 'recommendations subtab should be conditional');
  assert.match(block, /renderGenresBlock\(data\.genres\)/, 'general subtab should render genres chart');
  assert.match(block, /switchablePie\('audioChannels', getDep\('t'\)\('stats\.audio_channels_chart_title'\)/, 'technical subtab should render audio channels pie chart');
  assert.doesNotMatch(block, /genreModeControls|data-genre-unit/, 'genre chart should not expose multi-mode toggle controls');
});

test('stats recommendations subtab reuses visible recommendations and renders requested charts', () => {
  assert.match(statsSource, /function recommendationStatsEnabled\(\)[\s\S]*isRecommendationsEnabled/, 'recommendations stats should be gated by recommendations feature');
  const dataBlock = functionBlock(statsSource, 'buildRecommendationStatsData', 'recommendationStatsFilters');
  assert.match(dataBlock, /visibleRecommendations\(\)/, 'recommendations stats should reuse visibleRecommendations');
  assert.match(dataBlock, /filterItems\(\)/, 'recommendations per-media buckets should use sidebar-filtered media');
  assert.match(dataBlock, /mediaById = new Map\(allItems\.map/, 'recommendations stats should join recommendations to library media');
  assert.match(dataBlock, /recommendationCountBucketFilter/, 'recommendations stats should support a local recommendation-count bucket filter');
  assert.match(dataBlock, /recommendationScoreBucketFilter/, 'recommendations stats should support a local unknown-score bucket filter');
  assert.match(dataBlock, /perMediaBuckets = \{ '0': 0, '1': 0, '2': 0, '3plus': 0 \}/, 'recommendations stats should include zero-recommendation media buckets');
  assert.match(dataBlock, /folderMediaTotals/, 'recommendations stats should compute visible media totals per folder');
  assert.match(dataBlock, /folderMediaWithRecommendations/, 'recommendations stats should compute media with visible recommendations per folder');
  assert.match(dataBlock, /spaceMediaIds\.add\(mid\)/, 'space affected size should be based on media with visible space recommendations');
  assert.match(statsSource, /if \(score === '' \|\| score === null \|\| score === undefined\) return 'unknown'/, 'score distribution should keep missing scores in unknown bucket');
  const renderBlock = functionBlock(statsSource, 'buildRecommendationsStatsTab', 'renderQualityChart');
  assert.match(renderBlock, /recommendations_priority_distribution/, 'recommendations stats should render priority distribution');
  assert.match(renderBlock, /recommendations_type_distribution/, 'recommendations stats should render type distribution');
  assert.match(renderBlock, /recommendations_folder_distribution/, 'recommendations stats should render folder distribution');
  assert.match(renderBlock, /recommendations_media_by_folder/, 'recommendations stats should render media-with-recommendations by folder');
  assert.match(renderBlock, /recommendations_per_media/, 'recommendations stats should render recommendations per media');
  assert.match(renderBlock, /recommendations_score_distribution/, 'recommendations stats should render score distribution');
  assert.match(renderBlock, /recommendations_space_size/, 'recommendations stats should render affected space size KPI');
  assert.doesNotMatch(renderBlock, /recommendations_most_affected_media|recommendations_inconsistent_series/, 'recommendations stats should omit removed charts');
  assert.match(renderBlock, /makeRecommendationPie\(t\('stats\.recommendations_per_media'\)/, 'recommendations per media should render as a pie chart');
  assert.match(renderBlock, /typeEntries = RECOMMENDATION_TYPES[\s\S]*\.sort\(\(a, b\) => b\[1\] - a\[1\]\)/, 'type distribution should be sorted dynamically by descending count');
  assert.match(statsSource, /recommendations_priority_distribution[\s\S]*'recommendationPriority'/, 'priority pie should toggle recommendation priority filters');
  assert.match(statsSource, /recommendations_type_distribution[\s\S]*'recommendationType'/, 'type pie should toggle recommendation type filters');
  const folderImpactBlock = functionBlock(statsSource, 'makeFolderImpactBars', 'makeScoreBucketBars');
  assert.match(folderImpactBlock, /statsFilterAttrs\('folder'/, 'media-by-folder impact chart should apply folder sidebar filters');
  assert.match(statsSource, /recommendations_per_media[\s\S]*'recommendationCountBucket'/, 'recommendations per media pie should toggle count bucket filters');
  assert.match(renderBlock, /makeScoreBucketBars\(t\('stats\.recommendations_score_distribution'\)/, 'score distribution should use interactive score bucket bars');
  assert.match(statsSource, /filterKindForKey:\s*k => k === 'unknown' \? 'recommendationScoreBucket' : 'scoreRange'/, 'score buckets should use global score ranges when possible and local filter for unknown');
  assert.match(statsSource, /data-stats-rec-reset="1"/, 'local stats recommendation filters should be resettable');
  assert.match(statsSource, /syncRecommendationStatsSummary\(\)/, 'local stats recommendation filters should update the summary stats bar');
  const summaryBlock = functionBlock(statsSource, 'syncRecommendationStatsSummary', 'recommendationStatsFilters');
  assert.match(summaryBlock, /recommendationPriorityFilters/, 'stats summary sync should observe recommendation priority filters');
  assert.match(summaryBlock, /recommendationTypeFilters/, 'stats summary sync should observe recommendation type filters');
  assert.match(summaryBlock, /recommendationSummaryItems\(\)/, 'stats recommendation type/priority filters should update global summary stats from recommendation media');
  assert.match(statsSource, /getRecommendationStatsVisibleMedia/, 'stats should expose the locally filtered media set');
  const statsPanelBlock = functionBlock(statsSource, 'renderStatsPanel', 'statSwitchPie');
  assert.match(statsPanelBlock, /activeStatsSubtab === 'recommendations'[\s\S]*syncRecommendationStatsSummary\(\)/, 'stats panel rerenders should keep summary stats aligned with recommendation bucket filters');
  assert.match(appSource, /renderStats,\s*\n\s*applyStatsFilter/, 'stats module should receive the quick stats renderer');
  const filterBlock = functionBlock(appSource, 'applyStatsFilter', 'toggleTechnicalFilters');
  assert.match(filterBlock, /kind === 'recommendationPriority'/, 'stats filter applier should toggle recommendation priority');
  assert.match(filterBlock, /kind === 'recommendationType'/, 'stats filter applier should toggle recommendation type');
  assert.match(appSource, /getStatsScoreRangeState:\s*\(\) => \(\{ scoreMin, scoreMax, includeNoScore, qualityExclude \}\)/, 'stats should receive score range state for active bucket styling');
  assert.equal(frI18n.stats.recommendations_per_media_3plus, '3 recommandations');
  assert.equal(enI18n.stats.recommendations_per_media_3plus, '3 recommendations');
});

test('provider count chart displays raw counts without "media" unit suffix', () => {
  const block = functionBlock(statsSource, 'buildStats', 'renderStatsPanel');
  assert.match(block, /valueFormatter:\s*\(value\)\s*=>\s*String\(value\)/, 'provider count values should be displayed as raw numbers');
  assert.doesNotMatch(block, /stats\.media_count/, 'provider count chart should not append "media" unit text');
});

test('provider size chart uses library-size reference base (not cumulative provider-size base)', () => {
  const dataBlock = functionBlock(statsSource, 'buildStatsData', 'getScopedProviders');
  // referenceSize is the total library size — either accumulated in a single-pass
  // loop (current) or via items.reduce(...). Both expose the same invariant.
  assert.match(dataBlock, /referenceSize[,\s]/, 'provider stats should expose unique library-size reference base');

  const renderBlock = functionBlock(statsSource, 'buildStats', 'renderStatsPanel');
  assert.match(renderBlock, /size:\s*\{\s*percentBase:\s*Number\(provReferenceSize \|\| 0\)/, 'provider size pie should compute percentages against library-size reference base');
});

test('providers catalog loads runtime mapping API and logo catalog', () => {
  const block = functionBlock(appSource, 'loadProvidersCatalog');
  assert.match(block, /fetch\('\/api\/providers-map\?_=' \+ Date\.now\(\)\)/, 'providers mapping should come from runtime API');
  assert.match(block, /fetch\('\/api\/providers-logo\?_=' \+ Date\.now\(\)\)/, 'providers logos should come from runtime API');
  assert.doesNotMatch(block, /\/providers\.json/, 'legacy providers.json bundle should no longer drive mapping');
});

test('provider resolution maps null-or-missing entries to Autres with logo fallback', () => {
  const block = functionBlock(appSource, 'resolveProvider', 'getProviderNames');
  assert.match(block, /const normalizedName =[\s\S]*\? mappedValue\.trim\(\)[\s\S]*: 'Autres';/, 'unmapped providers should resolve to Autres');
  assert.match(block, /PROVIDERS_LOGOS\[normalizedName\] \|\| PROVIDERS_LOGOS\['Autres'\]/, 'provider logo should fallback to Autres logo');
});

test('displayed providers are deduplicated post-mapping and ordered with Autres last', () => {
  const block = functionBlock(appSource, 'getDisplayedProviders', '_providerGroupKey');
  assert.match(block, /if \(!grouped\.has\(displayName\)\) grouped\.set\(displayName, resolved\);/, 'displayed providers should deduplicate after mapping');
  assert.match(block, /return a\.name\.localeCompare\(b\.name, undefined, \{ sensitivity: 'base' \}\);/, 'mapped providers should be sorted alphabetically');
  assert.match(block, /if \(aIsOthers && !bIsOthers\) return 1;/, 'Autres should be sorted after mapped providers');
  assert.match(block, /name: _isOthersProviderName\(entry\.name\) \? DISPLAY_OTHERS_NAME : entry\.name/, 'Autres display label should be normalized once');
});

test('provider exclude requires at least one remaining non-Autres provider', () => {
  const block = functionBlock(appSource, '_matchesProviderFilters', '_canonicalProviderFilterKey');
  assert.match(block, /return remaining\.some\(\(p\) => p !== PROVIDER_OTHERS_KEY\);/, 'exclude mode should keep item only when a non-Autres provider remains');
});

test('filter order is centralized and explicit for desktop and mobile', () => {
  assert.match(appSource, /const FILTER_ORDER = \[\s*'type',\s*'folder',\s*'genre',\s*'streaming',\s*'audio_language',\s*'score',\s*'technical'\s*\];/, 'filter order should be declared once in a stable canonical list');
  const reorderBlock = functionBlock(appSource, 'ensureScoreFilterLast', '_dropdownSelectAll');
  assert.match(reorderBlock, /const desktopOrder = \['type', \.\.\.FILTER_ORDER\.filter\(k => k !== 'type'\), 'storage'\];/, 'desktop order should be derived from centralized filter order');
  assert.match(reorderBlock, /const mobileOrder = \['type', \.\.\.FILTER_ORDER\.filter\(k => k !== 'type'\), 'storage'\];/, 'mobile order should be derived from the same centralized filter order');
});

test('score filter UI uses a standard section label and avoids header range duplication', () => {
  const block = functionBlock(appSource, 'renderQualityFilter', 'renderResolutionFilter');
  assert.match(block, /<div class=\"storage-title\">' \+ t\('filters\.score'\) \+ '<\/div>'/, 'score filter should render a standard section title above its panel');
  assert.match(block, /score-filter-current/, 'score filter should expose current selected range in its body');
  assert.doesNotMatch(block, /score-filter-title/, 'score filter should not use a custom embedded title row');
  assert.doesNotMatch(block, /score-filter-range/, 'score filter should not render the old top-right range label');
});

test('filter inline-clear handler is ordered before trigger handler in events.js', () => {
  // .filter-dropdown-inline-clear is a child of .filter-dropdown-trigger.
  // If the trigger check runs first it intercepts the click and calls
  // toggleDropdown() instead of the clear function — the cross does nothing.
  // Search for the specific closest() call lines (not comments containing the class names).
  const clearIdx  = eventsSource.indexOf("closest('.filter-dropdown-inline-clear')");
  const triggerIdx = eventsSource.indexOf("closest('.filter-dropdown-trigger')");
  assert.ok(clearIdx !== -1, 'events.js must handle .filter-dropdown-inline-clear');
  assert.ok(triggerIdx !== -1, 'events.js must handle .filter-dropdown-trigger');
  assert.ok(
    clearIdx < triggerIdx,
    'inline-clear handler must be checked before trigger handler so the ✕ click is not swallowed'
  );
});

test('availability filter buttons use data-availability-value, not inline onclick', () => {
  // CSP script-src-attr blocks onclick="..." in HTML strings generated by JS.
  // Buttons must use data-availability-value="..." + event delegation instead.
  assert.doesNotMatch(
    appSource,
    /onclick=["']setAvailabilityFilter/,
    'availability pills must not use inline onclick= attributes (CSP violation)'
  );
  assert.match(
    appSource,
    /data-availability-value=/,
    'availability pills must carry data-availability-value for CSP-safe event delegation'
  );
  assert.match(
    eventsSource,
    /closest\('[^']*data-availability-value/,
    'events.js must delegate clicks on [data-availability-value] pills'
  );
});

test('export JSON button and handler are fully removed from source', () => {
  assert.doesNotMatch(indexSource, /cfgExportJsonBtn/, 'index.html must not contain cfgExportJsonBtn');
  assert.doesNotMatch(appSource, /exportLibraryJson/, 'app.js must not contain exportLibraryJson');
  assert.doesNotMatch(appSource, /libraryExportSource/, 'app.js must not contain libraryExportSource');
  assert.doesNotMatch(eventsSource, /cfgExportJsonBtn/, 'events.js must not contain cfgExportJsonBtn');
  const systemFr = frI18n?.settings?.system ?? {};
  assert.ok(!('export_json' in systemFr), 'fr.json must not have export_json key under settings.system');
  const systemEn = enI18n?.settings?.system ?? {};
  assert.ok(!('export_json' in systemEn), 'en.json must not have export_json key under settings.system');
});

test('_plogo does not call console.warn for missing logos', () => {
  const block = functionBlock(appSource, '_plogo', '_catVisible');
  assert.doesNotMatch(block, /console\.warn/, '_plogo must not warn on missing logos');
});

test('_scoreT and _tMaybe in settings.js do not call t() or console.warn', () => {
  const tMaybeBlock = functionBlock(settingsSource, '_tMaybe', '_scoreT');
  assert.doesNotMatch(tMaybeBlock, /\bt\(/, '_tMaybe must not call t() to avoid warn spam');
  assert.doesNotMatch(tMaybeBlock, /console\.warn/, '_tMaybe must not call console.warn');

  const scoreTBlock = functionBlock(settingsSource, '_scoreT', '_scoreKeyTokenLabel');
  assert.doesNotMatch(scoreTBlock, /console\.warn/, '_scoreT must not call console.warn');
  assert.doesNotMatch(scoreTBlock, /\bt\(/, '_scoreT must not call t() directly');
});

test('onboarding Next button uses data-onb-action to avoid double-fire', () => {
  const renderBlock = functionBlock(settingsSource, '_onbRender', '_onbStep0HTML');
  // Fix: _onbRender must NOT assign next.onclick — that was causing double-fire with addEventListener
  assert.doesNotMatch(renderBlock, /next\.onclick\s*=/, '_onbRender must not assign next.onclick (double-fire bug)');
  // Instead it sets data-onb-action so the single addEventListener handler can dispatch
  assert.match(renderBlock, /next\.dataset\.onbAction\s*=/, '_onbRender must set data-onb-action to signal scan vs next');

  // events.js must have exactly ONE handler on onbNextBtn that dispatches via dataset
  assert.match(eventsSource, /onbNextBtn[\s\S]*addEventListener[\s\S]*onbAction[\s\S]*launch[\s\S]*onbLaunchScan[\s\S]*onbNext/, 'events.js must dispatch Next based on data-onb-action');
  assert.doesNotMatch(eventsSource, /onbNextBtn[\s\S]*addEventListener[\s\S]*onbNext\s*\)/, 'events.js must not bind onbNext directly as the Next listener');
});

test('onboarding seerr step is not skipped in forward navigation', () => {
  // _onbFlow must always include seerr until explicitly skipped
  const flowBlock = functionBlock(settingsSource, '_onbFlow', '_onbCurrentStep');
  assert.match(flowBlock, /skippable[\s\S]*_onbSkippedStepIds/, '_onbFlow must gate seerr on the skipped set');
  // _onbSkipCurrentStep is the only way to add to the skipped set
  const skipBlock = functionBlock(settingsSource, '_onbSkipCurrentStep', 'showOnboarding');
  // Check that skipped step adds to the set
  assert.match(settingsSource, /_onbSkippedStepIds\.add\(current\.id\)/, 'only _onbSkipCurrentStep should add to the skipped set');
  // showOnboarding always resets the skipped set
  const showBlock = functionBlock(settingsSource, 'showOnboarding', '_onbRender');
  assert.match(showBlock, /_onbSkippedStepIds\s*=\s*new Set\(\)/, 'showOnboarding must reset the skipped set to guarantee seerr is visible by default');
});

test('loadLibrary scan timestamp guards against null — no epoch 1970 regression', () => {
  // The unguarded form `const d=new Date(data.scanned_at)` (direct assignment without ternary)
  // must not exist — new Date(null) produces epoch 1970
  assert.doesNotMatch(appSource, /=\s*new Date\(data\.scanned_at\)\s*;/, 'must not assign new Date(data.scanned_at) directly — null produces epoch 1970');

  // Must guard scanned_at before constructing the Date (ternary check)
  assert.match(appSource, /data\.scanned_at\s*\?/, 'must check data.scanned_at is truthy before calling new Date()');

  // Must validate the Date before rendering (isNaN guard)
  assert.match(appSource, /isNaN\(_scanD\.getTime\(\)\)/, 'must reject invalid Date objects via isNaN check');

  // Fallback branch must set plain text (no raw HTML with potentially epoch timestamp)
  assert.match(appSource, /_scanEl\.textContent\s*=/, 'fallback when no valid timestamp must use textContent, not innerHTML');
});

test('evolution timeline buildStatsData: file_created_at guarded with isNaN before bucketing', () => {
  const block = functionBlock(statsSource, 'buildStatsData', 'getScopedProviders');

  // Must use file_created_at — not added_at or first_seen_at
  assert.match(block, /if \(i\.file_created_at\)/, 'timeline must check i.file_created_at is truthy');

  // Must validate the date with isNaN — prevents "NaN-NaN" buckets from corrupting allByMonth
  assert.match(block, /isNaN\(d\.getTime\(\)\)/, 'timeline must discard Invalid Date via isNaN check');

  // The isNaN guard must be inside the file_created_at truthy block
  const fcBlock = block.slice(block.indexOf('if (i.file_created_at)'));
  assert.match(fcBlock, /isNaN\(d\.getTime\(\)\)/, 'isNaN guard must be inside the if (i.file_created_at) block');
});

test('evolution tab: not-enough-data falls back to a visible message rather than blank tab', () => {
  const block = functionBlock(statsSource, 'buildStats', 'renderStatsPanel');

  // Extract just the curveHtml assignment line (from "const curveHtml" to the next "const")
  const curveHtmlStart = block.indexOf('const curveHtml = data.timeline.hasEnoughData');
  assert.notEqual(curveHtmlStart, -1, 'curveHtml assignment must exist');
  const nextConst = block.indexOf('\n    const ', curveHtmlStart + 1);
  const curveHtmlAssignment = nextConst > 0 ? block.slice(curveHtmlStart, nextConst) : block.slice(curveHtmlStart);

  // The else branch must NOT be an empty string
  assert.doesNotMatch(curveHtmlAssignment,
    /:\s*''\s*;/,
    'curveHtml else branch must not be empty string — blank evolution tab is disallowed');

  // The else branch must render the not_enough_data i18n message
  assert.match(curveHtmlAssignment, /not_enough_data/,
    'curveHtml else branch must render stats.not_enough_data when no timeline data');

  // evolutionTabHtml must be assigned from curveHtml which always has content
  assert.match(block, /const evolutionTabHtml = curveHtml/, 'evolution tab HTML must come from curveHtml');
});

test('evolution graphs use buildCurveForPeriod with closure over data.timeline', () => {
  const block = functionBlock(statsSource, 'buildStats', 'renderStatsPanel');
  assert.match(block, /window\._buildCurveForPeriodGlobal\s*=\s*\(period\) => buildCurveForPeriod\(period, data\.timeline\)/,
    'curve period switch must use a closure over data.timeline, not a stale reference');
  assert.match(block, /buildCurveForPeriod\('12m', data\.timeline\)/,
    'initial curve render must use the 12m period with data.timeline');
});

test('buildStatsData uses i.file_created_at for evolution timeline (not scan timestamps)', () => {
  const block = functionBlock(statsSource, 'buildStatsData', 'getScopedProviders');

  // Must use file_created_at — movie file date / newest TV episode date
  assert.match(block, /i\.file_created_at/, 'timeline must read i.file_created_at');

  // Must NOT use i.added_at or i.first_seen_at — both are scan-time proxies, same month for all items
  assert.doesNotMatch(block, /if \(i\.added_at\)[\s\S]*allByDay/, 'timeline must not bucket on i.added_at');
  assert.doesNotMatch(block, /i\.first_seen_at/, 'timeline must not use i.first_seen_at directly');
});
