import { inject, reactive, shallowRef, watchEffect, toValue, type InjectionKey, type MaybeRef } from 'vue'

export interface M3Locale {
  /** BCP-47 language tag (e.g. 'en', 'es', 'pt') — read by locale-aware components (MRelativeTime) that use Intl formatting. */
  lang: string

  // Common
  search: string
  noResults: string
  close: string
  cancel: string
  confirm: string
  loading: string
  menu: string

  // Navigation
  previous: string
  next: string
  today: string
  more: string

  // Tables
  /** Selected rows with their count, `{count}` (plural block allowed): '{count} selected' */
  selectedCount: string
  /** Total rows with their count, `{count}` (plural block allowed): '{count, plural, one {# record} other {# records}}' */
  recordCount: string
  expand: string
  /** Collapses an expanded item (the opposite of `expand`) */
  collapse: string
  /** Clears a field's value (the × at its end) */
  clear: string
  increase: string
  decrease: string
  columns: string
  exportCsv: string
  noGroup: string

  // Tour
  finish: string

  // File upload
  dropText: string
  selectText: string
  maxSizePrefix: string
  remove: string

  // Pickers
  selectDate: string
  ok: string
  dateToggleInput: string
  dateToggleCalendar: string
  /** The date pickers' month/year button: opens the year grid */
  dateSwitchToYear: string
  /** The same button while the year grid is open: back to the days */
  dateSwitchToDay: string
  /** Calendar heatmap legend, low end */
  heatmapLess: string
  /** Calendar heatmap legend, high end */
  heatmapMore: string
  /** Meter group: what's left of max */
  meterRemaining: string
  /** Meter group header; {used} and {max} are replaced */
  meterUsedOf: string
  /** Phone input: the country selector */
  phoneCountry: string
  /** Phone input: the country search field */
  phoneSearchCountry: string
  /** Phone input: the number doesn't fit its country's length */
  phoneInvalid: string
  dateInputLabel: string
  selectTime: string
  timeHourSelection: string
  timeMinuteSelection: string
  timePeriodToggle: string
  timeToggleKeyboard: string
  timeToggleDial: string
  timeToggleScroll: string
  sheetExpand: string
  sheetCollapse: string
  sheetDismiss: string
  seekBar: string
  seekBarValue: string
  seekBarShowRemaining: string
  seekBarShowDuration: string
  selectRange: string
  pickStart: string
  pickEnd: string
  previousMonth: string
  nextMonth: string

  // Color picker
  selectColor: string
  colorHue: string
  colorSaturation: string
  colorBrightness: string
  colorAlpha: string
  colorEyedropper: string
  colorOriginal: string
  colorFormat: string
  colorRecent: string
  colorPresets: string

  // Scheduler
  dayView: string
  weekView: string
  allDay: string
  emojiSearch: string
  emojiNoResults: string
  emojiRecent: string
  emojiSkinTone: string
  emojiSkinTones: string
  emojiCategorySmileys: string
  emojiCategoryGestures: string
  emojiCategoryPeople: string
  emojiCategoryAnimals: string
  emojiCategoryNature: string
  emojiCategoryFood: string
  emojiCategoryActivities: string
  emojiCategoryTravel: string
  emojiCategoryObjects: string
  emojiCategorySymbols: string
  emojiCategoryFlags: string

  // Transfer list
  available: string
  selected: string
  noItems: string
  moveAllRight: string
  moveRight: string
  moveLeft: string
  moveAllLeft: string

  // Command palette / Spotlight
  searchCommand: string
  navigateHint: string
  selectHint: string
  openHint: string
  closeHint: string

  // Infinite scroll
  loadingMore: string
  noMoreItems: string

  // Rich text editor
  bold: string
  italic: string
  underline: string
  strikethrough: string
  highlight: string
  bulletList: string
  orderedList: string
  blockquote: string
  code: string
  alignLeft: string
  alignCenter: string
  alignRight: string
  undo: string
  redo: string
  link: string
  image: string
  paragraph: string
  heading1: string
  heading2: string
  heading3: string
  insertLink: string
  insertImage: string
  imageUrlLabel: string
  insert: string

  // JSON editor
  jsonValid: string
  jsonInvalid: string
  jsonFormat: string
  jsonMinify: string

  // JSON viewer
  /** A collapsed JSON array's size, `{count}` (plural block allowed) */
  jsonElements: string
  /** A collapsed JSON object's size, `{count}` (plural block allowed) */
  jsonFields: string

  // Result
  resultSuccessTitle: string
  resultSuccessDesc: string
  resultErrorTitle: string
  resultErrorDesc: string
  resultWarningTitle: string
  resultWarningDesc: string
  resultInfoTitle: string
  resultInfoDesc: string
  result404Title: string
  result404Desc: string
  result403Title: string
  result403Desc: string
  result500Title: string
  result500Desc: string

  // Chat bubble
  chatTyping: string
  chatRecordingAudio: string

  // Drag & drop list ({pos}/{total} are replaced at runtime)
  reorderHandle: string
  reorderGrabbed: string
  reorderMoved: string
  reorderDropped: string
  reorderCancelled: string

  // Transfer list (panes)
  selectAll: string
  clearSearch: string

  // Kanban ({column}/{pos}/{total} are replaced at runtime)
  kanbanMoved: string
  // MWindow title bar buttons
  windowMinimize: string
  windowMaximize: string
  windowRestore: string
  /** MMenuBar's accessible name */
  menuBarLabel: string
  /** Accessible name of a single button that holds an app's menus (MTitleBar's compact menus) */
  appMenuLabel: string
  // MPagination ({from}/{to}/{total} and {page}/{pages} are replaced at runtime)
  paginationRange: string
  paginationPage: string
  previousPage: string
  nextPage: string
  firstPage: string
  lastPage: string
  goToPage: string
  pagination: string
  opensInNewTab: string
  carousel: string
  carouselItem: string
  /** MSparkline's summary for screen readers: {first}, {last}, {min}, {max} */
  sparklineSummary: string
  /** MSlider range: its two thumbs */
  sliderRangeStart: string
  sliderRangeEnd: string
  // MMap (maplibre controls)
  mapTitle: string
  mapMarker: string
  mapZoomIn: string
  mapZoomOut: string
  mapResetBearing: string
  mapFindMyLocation: string
  mapLocationNotAvailable: string
  mapEnterFullscreen: string
  mapExitFullscreen: string
  mapToggleAttribution: string
  mapFeedback: string
  mapCtrlScroll: string
  mapCmdScroll: string
  mapTwoFingers: string
  mapLayers: string
  mapSearchLayers: string
  mapNoLayers: string
  mapShowLayer: string
  mapHideLayer: string
  mapOpacity: string
  /** MMapCluster's bubble: `{count}` points under it; a click zooms in */
  mapClusterZoom: string
  mapDownload: string
  mapNoBaseLayer: string
  mapHoverInfo: string
  mapNoValue: string
  mapMeasureDistance: string
  mapMeasureArea: string
  mapClearMeasurements: string
  mapDeleteMeasurement: string
  mapDrawPoint: string
  mapDrawLine: string
  mapDrawPolygon: string
  mapDeleteFeature: string
  mapTotal: string
  mapSearchPlaces: string
  mapAddress: string
  mapPressEnterToSearch: string
  mapSearching: string
  mapNoPlaces: string
  /** MMapRoute: a stop's name when it has no label (followed by its number) */
  mapRouteStop: string
  /** MMapRoute: the vehicle marker's accessible name */
  mapRouteVehicle: string
  /** MSpreadsheet: the grid's accessible name */
  spreadsheet: string
  /** MSpreadsheet: the formula bar's input */
  spreadsheetFormula: string
  /** MSpreadsheet: the box showing the selected cell's name (B3, A1:C4) */
  spreadsheetName: string
  /** MFormRenderer: the submit button */
  formSubmit: string
  /** MFormBuilder: the editing view */
  formBuilderEdit: string
  /** MFormBuilder: the form as it will look */
  formBuilderPreview: string
  /** MFormBuilder: the schema as JSON */
  formBuilderJson: string
  /** MFormBuilder: the field palette */
  formBuilderAddField: string
  /** MFormBuilder: an empty form */
  formBuilderEmpty: string
  /** MFormBuilder: the form settings */
  formBuilderForm: string
  /** MFormBuilder */
  formBuilderTitle: string
  /** MFormBuilder */
  formBuilderDescription: string
  /** MFormBuilder */
  formBuilderSubmitLabel: string
  /** MFormBuilder */
  formBuilderLabel: string
  /** MFormBuilder: the value key */
  formBuilderName: string
  /** MFormBuilder */
  formBuilderPlaceholder: string
  /** MFormBuilder */
  formBuilderHint: string
  /** MFormBuilder */
  formBuilderRequired: string
  /** MFormBuilder */
  formBuilderWidth: string
  /** MFormBuilder */
  formBuilderWidthFull: string
  /** MFormBuilder */
  formBuilderWidthHalf: string
  /** MFormBuilder */
  formBuilderWidthThird: string
  /** MFormBuilder */
  formBuilderWidthTwoThirds: string
  /** MFormBuilder */
  formBuilderOptions: string
  /** MFormBuilder */
  formBuilderMin: string
  /** MFormBuilder */
  formBuilderMax: string
  /** MFormBuilder */
  formBuilderStep: string
  /** MFormBuilder */
  formBuilderMinLength: string
  /** MFormBuilder */
  formBuilderMaxLength: string
  /** MFormBuilder */
  formBuilderPattern: string
  /** MFormBuilder */
  formBuilderPatternMessage: string
  /** MFormBuilder: textarea lines */
  formBuilderRows: string
  /** MFormBuilder: conditional field */
  formBuilderShowWhen: string
  /** MFormBuilder: no condition */
  formBuilderAlways: string
  /** MFormBuilder: the condition value */
  formBuilderEquals: string
  /** MFormBuilder */
  formBuilderDuplicate: string
  /** MFormBuilder */
  formBuilderDelete: string
  /** MFormBuilder: copy the JSON */
  formBuilderCopy: string
  /** MFormBuilder */
  formBuilderCopied: string
  /** MCodeEditor: copy button's tooltip and label */
  codeCopy: string
  /** MCodeEditor: shown once the code is copied */
  codeCopied: string
  /** Pane resize handle of MListDetail / MSupportingPane */
  paneResize: string
  /** Composer placeholder of MCommentThread */
  commentPlaceholder: string
  /** Reply composer label of MCommentThread ({name}) */
  commentReplyTo: string
  commentReply: string
  commentEdit: string
  commentDelete: string
  commentSave: string
  commentSend: string
  commentEdited: string
  commentActions: string
  commentShowReply: string
  /** MCommentThread collapsed replies ({count}) */
  commentShowReplies: string
  commentHideReplies: string
  reactionAdd: string
  /** Accessible label of an MReactions chip ({emoji}, {count}) */
  reactionCount: string
  /** MAvatarGroup overflow chip label ({count}) */
  avatarGroupMore: string
  /** MFormBuilder: what the preview submitted */
  formBuilderSubmitted: string
  /** MFormBuilder: the inspector with nothing selected */
  formBuilderSelectField: string
  /** MFormBuilder: field type */
  formFieldText: string
  /** MFormBuilder: field type */
  formFieldEmail: string
  /** MFormBuilder: field type */
  formFieldPassword: string
  /** MFormBuilder: field type */
  formFieldTel: string
  /** MFormBuilder: field type */
  formFieldUrl: string
  /** MFormBuilder: field type */
  formFieldTextarea: string
  /** MFormBuilder: field type */
  formFieldNumber: string
  /** MFormBuilder: field type */
  formFieldSelect: string
  /** MFormBuilder: field type */
  formFieldAutocomplete: string
  /** MFormBuilder: field type */
  formFieldRadio: string
  /** MFormBuilder: field type */
  formFieldCheckbox: string
  /** MFormBuilder: field type */
  formFieldSwitch: string
  /** MFormBuilder: field type */
  formFieldDate: string
  /** MFormBuilder: field type */
  formFieldTime: string
  /** MFormBuilder: field type */
  formFieldSlider: string
  /** MFormBuilder: field type */
  formFieldRating: string
  /** MFormBuilder: field type */
  formFieldPhone: string
  /** MFormBuilder: field type */
  formFieldHeading: string
  /** MFormBuilder: field type */
  formFieldDivider: string
  /** MPdfSigner: field type */
  pdfSignSignature: string
  /** MPdfSigner: field type */
  pdfSignInitials: string
  /** MPdfSigner: field type */
  pdfSignName: string
  /** MPdfSigner: field type */
  pdfSignDate: string
  /** MPdfSigner: field type */
  pdfSignText: string
  /** MPdfSigner: field type */
  pdfSignCheckbox: string
  /** MPdfSigner: an empty signature field */
  pdfSignHere: string
  /** MPdfSigner: go to the next empty field */
  pdfSignNext: string
  /** MPdfSigner: done signing */
  pdfSignFinish: string
  /** MPdfSigner: {done} and {total} are replaced */
  pdfSignProgress: string
  /** MPdfSigner: draw a signature */
  pdfSignDraw: string
  /** MPdfSigner: type a signature */
  pdfSignTypeIt: string
  /** MPdfSigner: use this signature */
  pdfSignAdopt: string
  /** MPdfSigner: the field palette */
  pdfSignAddField: string
  /** MPdfSigner */
  pdfSignRequired: string
  /** MPdfSigner */
  pdfSignDelete: string
  /** MPdfSigner: every field is filled */
  pdfSignComplete: string
  // MTrackingTimeline ({time} is a clock time)
  trackingArrives: string
  trackingArrivingNow: string
  trackingDelivered: string
  trackingDelayed: string
  trackingCanceled: string
  trackingShowDetails: string
  trackingHideDetails: string
  filterMatchAll: string
  filterMatchAny: string
  filterAddCondition: string
  filterAddGroup: string
  filterRemoveCondition: string
  filterRemoveGroup: string
  filterField: string
  filterOperator: string
  filterValue: string
  filterFrom: string
  filterTo: string
  filterNoConditions: string
  filterOpContains: string
  filterOpNotContains: string
  filterOpEquals: string
  filterOpNotEquals: string
  filterOpStartsWith: string
  filterOpEndsWith: string
  filterOpGt: string
  filterOpGte: string
  filterOpLt: string
  filterOpLte: string
  filterOpBetween: string
  filterOpIn: string
  filterOpNotIn: string
  filterOpIsTrue: string
  filterOpIsFalse: string
  filterOpIsEmpty: string
  filterOpIsNotEmpty: string
  filterOpAfter: string
  filterOpBefore: string
  cronExpression: string
  cronInvalid: string
  cronNextRuns: string
  cronFreqMinutes: string
  cronFreqHourly: string
  cronFreqDaily: string
  cronFreqWeekly: string
  cronFreqMonthly: string
  cronFreqCustom: string
  cronEvery: string
  cronMinute: string
  cronTime: string
  cronDayOfMonth: string
  cronEveryMinute: string
  cronEveryNMinutes: string
  cronHourlyAt: string
  cronAt: string
  cronEveryNHoursAt: string
  cronMinutesOfHours: string
  cronOnDaysOfMonth: string
  cronInMonths: string
  cronRange: string
  country: string
  timeZone: string
  cameraStart: string
  cameraStarting: string
  cameraCapture: string
  cameraRetake: string
  cameraUsePhoto: string
  cameraSwitch: string
  cameraDenied: string
  cameraUnavailable: string
  cameraUnsupported: string
  cameraFailed: string
  qrHint: string
  qrUnsupported: string
  recorderStart: string
  recorderStop: string
  recorderPause: string
  recorderResume: string
  recorderDiscard: string
  recorderUse: string
  recorderPlay: string
  recorderPausePlayback: string
  recorderRecording: string
  micDenied: string
  micUnavailable: string
  micUnsupported: string
  dashGrabbed: string
  dashPlaced: string
  dashDropped: string
  dashCancelled: string
  dashResize: string
  diffUnchanged: string
  diffSplit: string
  diffUnified: string
  diffNoChanges: string
  notifTitle: string
  notifMarkAllRead: string
  notifAll: string
  notifUnread: string
  notifEmpty: string
  notifToday: string
  notifYesterday: string
  notifDismiss: string
  notifMarkRead: string
  notifMarkUnread: string
  /** MTimeline's button past `limit`; `{count}` is how many entries are hidden */
  timelineShowMore: string
  timelineShowLess: string
  // Media players (MVideoPlayer, MAudioPlayer); `{seconds}` is the skip length
  mediaPlayer: string
  mediaPlay: string
  mediaPause: string
  mediaReplay: string
  mediaSeekBack: string
  mediaSeekForward: string
  mediaSeconds: string
  mediaMute: string
  mediaUnmute: string
  mediaVolume: string
  mediaFullscreen: string
  mediaExitFullscreen: string
  mediaPictureInPicture: string
  mediaSettings: string
  mediaSpeed: string
  mediaSpeedNormal: string
  mediaSubtitles: string
  mediaSubtitlesOff: string
  mediaQuality: string
  mediaQualityAuto: string
  mediaLive: string
  mediaError: string
  mediaRepeat: string
  mediaRepeatOne: string
  mediaShuffle: string
  // MPdfViewer; `{current}`/`{total}` count search matches
  pdfViewer: string
  pdfThumbnails: string
  pdfOutline: string
  pdfPage: string
  pdfZoom: string
  pdfZoomIn: string
  pdfZoomOut: string
  pdfFitWidth: string
  pdfFitPage: string
  pdfSearch: string
  pdfSearchPrevious: string
  pdfSearchNext: string
  pdfMatchCount: string
  pdfNoMatches: string
  pdfMore: string
  pdfRotate: string
  pdfDownload: string
  pdfPrint: string
  pdfFullscreen: string
  pdfExitFullscreen: string
  pdfPassword: string
  pdfPasswordLabel: string
  pdfWrongPassword: string
  pdfOpen: string
  pdfError: string
  pdfLoading: string
  pdfAnnotate: string
  pdfSelect: string
  pdfHighlight: string
  pdfNote: string
  pdfDraw: string
  pdfEraser: string
  pdfInkWidth: string
  pdfColor: string
  pdfUndo: string
  pdfCopy: string
  pdfDelete: string
  pdfNotePlaceholder: string
  pdfAddComment: string
  flowCanvas: string
  flowNode: string
  flowEdge: string
  flowZoomIn: string
  flowZoomOut: string
  flowFitView: string
  flowLock: string
  flowUnlock: string
  flowUndo: string
  flowRedo: string
  flowMinimap: string
  flowMoved: string
  flowConnected: string
  flowDeleted: string
  flowDeleteEdge: string
  flowDelete: string
  ganttChart: string
  ganttTask: string
  ganttStart: string
  ganttEnd: string
  ganttDuration: string
  ganttProgress: string
  ganttDays: string
  ganttHours: string
  ganttMilestone: string
  ganttQuarter: string
  ganttToday: string
  ganttZoomIn: string
  ganttZoomOut: string
  ganttExpandAll: string
  ganttCollapseAll: string
  ganttExpand: string
  ganttCollapse: string
  ganttUndo: string
  ganttRedo: string
  ganttScaleHour: string
  ganttScaleDay: string
  ganttScaleWeek: string
  ganttScaleMonth: string
  ganttScaleQuarter: string
  ganttScaleYear: string
  ganttMoved: string
  ganttProgressSet: string
  ganttLinked: string
  ganttUnlink: string
  ganttDeleted: string
  ganttDelete: string
  ganttReordered: string
  ganttSlack: string
  ganttCritical: string
  ganttBaseline: string
  ganttEmpty: string
  ganttResize: string
  ganttFit: string
  ganttShowList: string
  ganttHideList: string
  timelineResource: string
  timelineConflict: string
  timelineMoved: string
  timelineEmpty: string
  cropArea: string
  cropRotateLeft: string
  cropRotateRight: string
  cropFlip: string
  cropReset: string
  cropFree: string
  drawCanvas: string
  drawTools: string
  drawMore: string
  drawSelect: string
  drawPan: string
  drawPen: string
  drawBrush: string
  drawMarker: string
  drawHighlighter: string
  drawEraser: string
  drawStrokeEraser: string
  drawLine: string
  drawArrow: string
  drawRect: string
  drawEllipse: string
  drawText: string
  drawFill: string
  drawColor: string
  floorPlan: string
  floorSeats: string
  floorRotate: string
  floorTools: string
  floorMove: string
  floorDrawWall: string
  floorDrawZone: string
  floorAddTable: string
  floorAddDecor: string
  floorDuplicate: string
  floorDelete: string
  floorUndo: string
  floorRedo: string
  floorLabel: string
  floorSeatsField: string
  floorShape: string
  floorRound: string
  floorSquare: string
  floorLong: string
  floorAngle: string
  /** A door's button: hinge it on the other side */
  floorFlip: string
  floorZoomIn: string
  floorZoomOut: string
  floorZoomFit: string
  floorOverlaps: string
  floorSeatN: string
  floorDrawShape: string
  floorShapeHint: string
  floorColor: string
  floorThickness: string
  floorWidth: string
  floorHeight: string
  floorMerge: string
  floorSplit: string
  floorNothingPicked: string
  floorTablesPicked: string
  floorTableN: string
  floorZone: string
  floorWall: string
  floorDeleteCorner: string
  floorFinishWall: string
  floorCancel: string
  floorDecorDoor: string
  floorDecorWindow: string
  floorDecorPlant: string
  floorDecorColumn: string
  floorDecorRestroom: string
  floorDecorKitchen: string
  floorDecorRegister: string
  floorDecorStairs: string
  floorDecorLabel: string
  drawCustomColor: string
  drawSize: string
  drawUndo: string
  drawRedo: string
  drawDelete: string
  drawLayers: string
  drawLayer: string
  drawLayerName: string
  drawAddLayer: string
  drawDeleteLayer: string
  drawShowLayer: string
  drawHideLayer: string
  drawLockLayer: string
  drawUnlockLayer: string
  drawLayerUp: string
  drawLayerDown: string
  // MBeforeAfter
  compareBefore: string
  compareAfter: string
  compareSlider: string
  // MCreditCardInput
  cardNumber: string
  cardExpiry: string
  cardCvc: string
  cardName: string
  cardInvalidNumber: string
  cardInvalidExpiry: string
  cardInvalidCvc: string
  // Form validation (MForm, field `rules`)
  validationRequired: string
  validationInvalid: string
  validationEmail: string
  validationUrl: string
  validationMinLength: string
  validationMaxLength: string
  validationMinItems: string
  validationMaxItems: string
  validationMin: string
  validationMax: string
  validationPattern: string
  validationSameAs: string
  // MPosKeypad
  keypadDelete: string
  keypadClear: string
  keypadChange: string
  keypadRemaining: string
  // MSeatMap ({seat} is replaced at runtime)
  seatStage: string
  seatAvailable: string
  seatSelected: string
  seatOccupied: string
  seatLabel: string
  // MReceipt
  receiptSubtotal: string
  receiptTotal: string
  receiptPaid: string
  receiptChange: string
  // MProductConfigurator ({n} is replaced at runtime)
  configRequired: string
  configOptional: string
  configChooseUpTo: string
  configChooseAtLeast: string
  configChooseExactly: string
  configUnavailable: string
  configQuantity: string
  configIncrease: string
  configDecrease: string
  // MAvailabilityCalendar ({n} is replaced at runtime)
  availNight: string
  availNights: string
  availMinNights: string
  availCheckIn: string
  availCheckOut: string
  availSelectCheckIn: string
  availSelectCheckOut: string
  availUnavailable: string
  // MCandlestickChart
  chartOpen: string
  chartHigh: string
  chartLow: string
  chartClose: string
  chartVolume: string
  // MOrderBook
  bookPrice: string
  bookSize: string
  bookTotal: string
  bookSpread: string
  // MMortgageCalculator ({n} is replaced at runtime)
  mortgagePrice: string
  mortgageDown: string
  mortgageRate: string
  mortgageTerm: string
  mortgageYears: string
  mortgageLoan: string
  mortgageMonthly: string
  mortgageFirstPayment: string
  mortgageLastPayment: string
  mortgagePrincipal: string
  mortgageInterest: string
  mortgageTotal: string
  mortgageSchedule: string
  mortgageYear: string
  mortgageBalance: string
  // MBodyMap ({part} is replaced at runtime)
  bodyFront: string
  bodyBack: string
  bodyRight: string
  bodyLeft: string
  bodyRear: string
  bodyHead: string
  bodyNeck: string
  bodyChest: string
  bodyAbdomen: string
  bodyPelvis: string
  bodyShoulder: string
  bodyUpperArm: string
  bodyForearm: string
  bodyHand: string
  bodyThigh: string
  bodyKnee: string
  bodyLeg: string
  bodyFoot: string
  bodyUpperBack: string
  bodyLowerBack: string
  bodyGlute: string
  bodyCalf: string
  // MOdontogram ({n} is replaced at runtime)
  odontoTooth: string
  odontoUpper: string
  odontoLower: string
  odontoMesial: string
  odontoDistal: string
  odontoBuccal: string
  odontoLingual: string
  odontoOcclusal: string
  odontoCaries: string
  odontoFilling: string
  odontoSealant: string
  odontoCrown: string
  odontoRootCanal: string
  odontoImplant: string
  odontoMissing: string
  odontoExtraction: string
  odontoEraser: string
  // MVitalsChart
  vitalsNormal: string
  vitalsHigh: string
  vitalsLow: string
  vitalsNoData: string
  // MQuiz ({n}, {total}, {score}, {answer} are replaced at runtime)
  quizCheck: string
  quizNext: string
  quizFinish: string
  quizCorrect: string
  quizIncorrect: string
  quizCorrectAnswer: string
  quizQuestionOf: string
  quizScore: string
  quizPassed: string
  quizFailed: string
  quizRetry: string
  quizTrue: string
  quizFalse: string
  quizSelectAll: string
  quizOrderHint: string
  quizMoveUp: string
  quizMoveDown: string
  quizTypeAnswer: string
  quizTimeLeft: string
  quizReview: string
  // MCertificate
  certTitle: string
  certPresentedTo: string
  certDate: string
  certId: string
  // Games
  /** Spin button of the game components (MSpinWheel, MSlotMachine) */
  gameSpin: string
  gameSpinning: string
  /** Announced when a game stops, `{result}` */
  gameResult: string
  spinWheelLabel: string
  rouletteLabel: string
  /** Announced when the ball rests: `{number}`, `{color}` */
  rouletteResult: string
  rouletteRed: string
  rouletteBlack: string
  rouletteGreen: string
  rouletteTableLabel: string
  /** Column bet box */
  rouletteColumn: string
  rouletteDozen1: string
  rouletteDozen2: string
  rouletteDozen3: string
  /** Low (1–18) box */
  rouletteLow: string
  /** High (19–36) box */
  rouletteHigh: string
  rouletteEven: string
  rouletteOdd: string
  /** A betting spot's chips, `{amount}` */
  rouletteOnSpot: string
  slotMachineLabel: string
  diceRoll: string
  diceRolling: string
  /** Announced after a roll: `{values}`, `{total}` */
  diceResult: string
  /** Dice's accessible name, `{values}` */
  diceShowing: string
  coinFlip: string
  coinFlipping: string
  coinHeads: string
  coinTails: string
  scratchHint: string
  scratchReveal: string
  playingCardAce: string
  playingCardJack: string
  playingCardQueen: string
  playingCardKing: string
  playingCardJoker: string
  playingCardSpades: string
  playingCardHearts: string
  playingCardDiamonds: string
  playingCardClubs: string
  /** A card's accessible name: `{rank}`, `{suit}` */
  playingCardName: string
  playingCardFaceDown: string

  // Assorted component strings (1.13.1)
  /** Marks an optional step or field */
  optional: string
  /** Copies something to the clipboard (MCopyButton) */
  copy: string
  /** Shown once copied (MCopyButton) */
  copied: string
  /** Exports data (MExportButton) */
  export: string
  /** MBreadcrumbs' navigation landmark */
  breadcrumb: string
  /** MSignaturePad's drawing area */
  signaturePad: string
  /** MCodeEditor's label for text with no language */
  plainText: string
  /** MShader's fallback when the browser can't run it */
  shaderUnsupported: string
  /** The rows on screen in MVirtualTable's footer, `{start}` and `{end}` */
  showingRange: string
  /** MFlow's role for screen readers (aria-roledescription) */
  flowRoleDescription: string

  // Assorted component strings (1.13.2)
  /** Each MPinInput box's accessible name: `{index}`, `{total}` */
  pinDigit: string
  /** MRichTextEditor's placeholder when none is given */
  editorPlaceholder: string
  /** MPasswordMeter's default labels, weakest to strongest */
  passwordVeryWeak: string
  passwordWeak: string
  passwordFair: string
  passwordGood: string
  passwordStrong: string
  /** MFloorPlan's default table statuses */
  floorFree: string
  floorOccupied: string
  floorBillRequested: string
  floorReserved: string
  /** MRating's value for screen readers: `{value}`, `{max}` */
  ratingValue: string
}

export const defaultLocale: M3Locale = {
  lang: 'en',

  search: 'Search...',
  noResults: 'No results',
  close: 'Close',
  menu: 'Menu',
  cancel: 'Cancel',
  confirm: 'Confirm',
  loading: 'Loading',

  previous: 'Previous',
  next: 'Next',
  today: 'Today',
  more: 'more',

  selectedCount: '{count} selected',
  recordCount: '{count, plural, one {# record} other {# records}}',
  expand: 'Expand',
  collapse: 'Collapse',
  clear: 'Clear',
  increase: 'Increase',
  decrease: 'Decrease',
  columns: 'Columns',
  exportCsv: 'Export CSV',
  noGroup: 'No group',

  finish: 'Finish',

  dropText: 'Drop files here or',
  selectText: 'browse',
  maxSizePrefix: 'Max.',
  remove: 'Remove',

  selectDate: 'Select date',
  ok: 'OK',
  dateToggleInput: 'Switch to text input',
  dateToggleCalendar: 'Switch to calendar',
  dateSwitchToYear: 'Switch to selecting a year',
  dateSwitchToDay: 'Switch to selecting a day',
  heatmapLess: 'Less',
  heatmapMore: 'More',
  meterRemaining: 'Remaining',
  meterUsedOf: '{used} of {max}',
  phoneCountry: 'Country',
  phoneSearchCountry: 'Search country',
  phoneInvalid: 'Incomplete phone number',
  dateInputLabel: 'Date',
  selectTime: 'Select time',
  timeHourSelection: 'Select hour',
  timeMinuteSelection: 'Select minutes',
  timePeriodToggle: 'Select AM or PM',
  timeToggleKeyboard: 'Switch to text input mode',
  timeToggleDial: 'Switch to clock mode',
  timeToggleScroll: 'Switch to scroll mode',
  sheetExpand: 'Expand bottom sheet',
  sheetCollapse: 'Collapse bottom sheet',
  sheetDismiss: 'Dismiss bottom sheet',
  seekBar: 'Seek',
  seekBarValue: '{position} of {duration}',
  seekBarShowRemaining: 'Show remaining time',
  seekBarShowDuration: 'Show total time',
  selectRange: 'Select range',
  pickStart: 'Select start',
  pickEnd: 'Select end',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  selectColor: 'Select color',
  colorHue: 'Hue',
  colorSaturation: 'Saturation',
  colorBrightness: 'Brightness',
  colorAlpha: 'Opacity',
  colorEyedropper: 'Pick a color from the screen',
  colorOriginal: 'Original color',
  colorFormat: 'Color format',
  colorRecent: 'Recent',
  colorPresets: 'Presets',

  dayView: 'Day',
  weekView: 'Week',
  allDay: 'All day',
  emojiSearch: 'Search emoji',
  emojiNoResults: 'No emoji found',
  emojiRecent: 'Recently used',
  emojiSkinTone: 'Skin tone',
  emojiSkinTones: 'No skin tone|Light|Medium-light|Medium|Medium-dark|Dark',
  emojiCategorySmileys: 'Smileys',
  emojiCategoryGestures: 'Gestures',
  emojiCategoryPeople: 'People',
  emojiCategoryAnimals: 'Animals',
  emojiCategoryNature: 'Nature',
  emojiCategoryFood: 'Food & drink',
  emojiCategoryActivities: 'Activities',
  emojiCategoryTravel: 'Travel & places',
  emojiCategoryObjects: 'Objects',
  emojiCategorySymbols: 'Symbols',
  emojiCategoryFlags: 'Flags',

  available: 'Available',
  selected: 'Selected',
  noItems: 'No items',
  moveAllRight: 'Move all right',
  moveRight: 'Move selected right',
  moveLeft: 'Move selected left',
  moveAllLeft: 'Move all left',

  searchCommand: 'Search command...',
  navigateHint: 'navigate',
  selectHint: 'select',
  openHint: 'open',
  closeHint: 'close',

  loadingMore: 'Loading...',
  noMoreItems: 'No more items',

  bold: 'Bold',
  italic: 'Italic',
  underline: 'Underline',
  strikethrough: 'Strikethrough',
  highlight: 'Highlight',
  bulletList: 'Bullet list',
  orderedList: 'Ordered list',
  blockquote: 'Blockquote',
  code: 'Code',
  alignLeft: 'Align left',
  alignCenter: 'Align center',
  alignRight: 'Align right',
  undo: 'Undo',
  redo: 'Redo',
  link: 'Link',
  image: 'Image',
  paragraph: 'Paragraph',
  heading1: 'Heading 1',
  heading2: 'Heading 2',
  heading3: 'Heading 3',
  insertLink: 'Insert link',
  insertImage: 'Insert image',
  imageUrlLabel: 'Image URL',
  insert: 'Insert',

  jsonValid: 'Valid',
  jsonInvalid: 'Invalid',
  jsonFormat: 'Format',
  jsonMinify: 'Minify',

  jsonElements: '{count, plural, one {# element} other {# elements}}',
  jsonFields: '{count, plural, one {# field} other {# fields}}',

  // Result
  resultSuccessTitle: 'Success',
  resultSuccessDesc: 'The action was completed successfully.',
  resultErrorTitle: 'Something went wrong',
  resultErrorDesc: 'An unexpected error occurred. Please try again.',
  resultWarningTitle: 'Warning',
  resultWarningDesc: 'Something needs your attention.',
  resultInfoTitle: 'Information',
  resultInfoDesc: 'Here is something you should know.',
  result404Title: 'Page not found',
  result404Desc: 'The page you are looking for does not exist or has been moved.',
  result403Title: 'Access denied',
  result403Desc: 'You don\'t have permission to view this resource.',
  result500Title: 'Server error',
  result500Desc: 'The server could not process the request.',

  // Chat bubble
  chatTyping: 'Typing…',
  chatRecordingAudio: 'Recording audio…',

  // Drag & drop list ({pos}/{total} are replaced at runtime)
  reorderHandle: 'Reorder',
  reorderGrabbed: 'Item grabbed, position {pos} of {total}. Use the arrow keys to move it, Space to drop it, Escape to cancel.',
  reorderMoved: 'Moved to position {pos} of {total}.',
  reorderDropped: 'Item dropped at position {pos} of {total}.',
  reorderCancelled: 'Reorder cancelled.',

  // Transfer list (panes)
  selectAll: 'Select all',
  clearSearch: 'Clear search',

  // Kanban ({column}/{pos}/{total} are replaced at runtime)
  kanbanMoved: 'Moved to {column}, position {pos} of {total}.',
  windowMinimize: 'Minimize',
  windowMaximize: 'Maximize',
  windowRestore: 'Restore',
  menuBarLabel: 'Menu bar',
  appMenuLabel: 'Application menu',
  // MPagination ({from}/{to}/{total} and {page}/{pages} are replaced at runtime)
  paginationRange: '{from}–{to} of {total}',
  paginationPage: 'Page {page} of {pages}',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  firstPage: 'First page',
  lastPage: 'Last page',
  goToPage: 'Page {page}',
  pagination: 'Pagination',
  opensInNewTab: 'opens in a new tab',
  carousel: 'Carousel',
  carouselItem: '{index} of {count}',
  sparklineSummary: 'From {first} to {last}, low {min}, high {max}',
  sliderRangeStart: 'Range start',
  sliderRangeEnd: 'Range end',
  // MMap (maplibre controls)
  mapTitle: 'Map',
  mapMarker: 'Map marker',
  mapZoomIn: 'Zoom in',
  mapZoomOut: 'Zoom out',
  mapResetBearing: 'Reset bearing to north',
  mapFindMyLocation: 'Find my location',
  mapLocationNotAvailable: 'Location not available',
  mapEnterFullscreen: 'Enter fullscreen',
  mapExitFullscreen: 'Exit fullscreen',
  mapToggleAttribution: 'Toggle attribution',
  mapFeedback: 'Map feedback',
  mapCtrlScroll: 'Use Ctrl + scroll to zoom the map',
  mapCmdScroll: 'Use ⌘ + scroll to zoom the map',
  mapTwoFingers: 'Use two fingers to move the map',
  mapLayers: 'Layers',
  mapSearchLayers: 'Search layers',
  mapNoLayers: 'No layers',
  mapShowLayer: 'Show layer',
  mapHideLayer: 'Hide layer',
  mapOpacity: 'Opacity',
  mapClusterZoom: '{count} places, zoom in',
  mapDownload: 'Download',
  mapNoBaseLayer: 'No base layer',
  mapHoverInfo: 'Info on hover',
  mapNoValue: 'Not available',
  mapMeasureDistance: 'Measure distance',
  mapMeasureArea: 'Measure area',
  mapClearMeasurements: 'Clear measurements',
  mapDeleteMeasurement: 'Delete measurement',
  mapDrawPoint: 'Draw a point',
  mapDrawLine: 'Draw a line',
  mapDrawPolygon: 'Draw a polygon',
  mapDeleteFeature: 'Delete the selected shape',
  mapTotal: 'Total',
  mapSearchPlaces: 'Search places',
  mapAddress: 'Address',
  mapPressEnterToSearch: 'Press Enter to search',
  mapSearching: 'Searching…',
  mapNoPlaces: 'No places found',
  mapRouteStop: 'Stop',
  mapRouteVehicle: 'Vehicle',
  spreadsheet: 'Spreadsheet',
  spreadsheetFormula: 'Formula',
  spreadsheetName: 'Name box',
  formSubmit: 'Submit',
  formBuilderEdit: 'Edit',
  formBuilderPreview: 'Preview',
  formBuilderJson: 'JSON',
  formBuilderAddField: 'Add a field',
  formBuilderEmpty: 'No fields yet: add one from the list',
  formBuilderForm: 'Form',
  formBuilderTitle: 'Title',
  formBuilderDescription: 'Description',
  formBuilderSubmitLabel: 'Submit button text',
  formBuilderLabel: 'Label',
  formBuilderName: 'Name (key)',
  formBuilderPlaceholder: 'Placeholder',
  formBuilderHint: 'Help text',
  formBuilderRequired: 'Required',
  formBuilderWidth: 'Width',
  formBuilderWidthFull: 'Full',
  formBuilderWidthHalf: 'Half',
  formBuilderWidthThird: 'Third',
  formBuilderWidthTwoThirds: 'Two thirds',
  formBuilderOptions: 'Options, one per line (label or label=value)',
  formBuilderMin: 'Minimum',
  formBuilderMax: 'Maximum',
  formBuilderStep: 'Step',
  formBuilderMinLength: 'Minimum length',
  formBuilderMaxLength: 'Maximum length',
  formBuilderPattern: 'Pattern (regular expression)',
  formBuilderPatternMessage: 'Message when it doesn’t match',
  formBuilderRows: 'Lines',
  formBuilderShowWhen: 'Show only when',
  formBuilderAlways: 'Always',
  formBuilderEquals: 'is',
  formBuilderDuplicate: 'Duplicate',
  formBuilderDelete: 'Delete',
  formBuilderCopy: 'Copy',
  formBuilderCopied: 'Copied',
  codeCopy: 'Copy code',
  codeCopied: 'Copied',
  paneResize: 'Resize panes',
  commentPlaceholder: 'Add a comment…',
  commentReplyTo: 'Reply to {name}…',
  commentReply: 'Reply',
  commentEdit: 'Edit',
  commentDelete: 'Delete',
  commentSave: 'Save',
  commentSend: 'Send',
  commentEdited: 'edited',
  commentActions: 'Comment actions',
  commentShowReply: 'View 1 reply',
  commentShowReplies: 'View {count} replies',
  commentHideReplies: 'Hide replies',
  reactionAdd: 'Add reaction',
  reactionCount: '{emoji}: {count}',
  avatarGroupMore: '{count} more',
  formBuilderSubmitted: 'Submitted values',
  formBuilderSelectField: 'Select a field to edit it',
  formFieldText: 'Text',
  formFieldEmail: 'Email',
  formFieldPassword: 'Password',
  formFieldTel: 'Phone (plain)',
  formFieldUrl: 'Link',
  formFieldTextarea: 'Long text',
  formFieldNumber: 'Number',
  formFieldSelect: 'Dropdown',
  formFieldAutocomplete: 'Searchable list',
  formFieldRadio: 'Single choice',
  formFieldCheckbox: 'Checkbox',
  formFieldSwitch: 'Switch',
  formFieldDate: 'Date',
  formFieldTime: 'Time',
  formFieldSlider: 'Slider',
  formFieldRating: 'Rating',
  formFieldPhone: 'Phone with country',
  formFieldHeading: 'Heading',
  formFieldDivider: 'Divider',
  pdfSignSignature: 'Signature',
  pdfSignInitials: 'Initials',
  pdfSignName: 'Name',
  pdfSignDate: 'Date',
  pdfSignText: 'Text',
  pdfSignCheckbox: 'Checkbox',
  pdfSignHere: 'Sign here',
  pdfSignNext: 'Next field',
  pdfSignFinish: 'Finish',
  pdfSignProgress: '{done} of {total} fields',
  pdfSignDraw: 'Draw',
  pdfSignTypeIt: 'Type',
  pdfSignAdopt: 'Sign',
  pdfSignAddField: 'Add a field',
  pdfSignRequired: 'Required',
  pdfSignDelete: 'Delete field',
  pdfSignComplete: 'Every field is filled',
  trackingArrives: 'Arrives {time}',
  trackingArrivingNow: 'Arriving now',
  trackingDelivered: 'Delivered',
  trackingDelayed: 'Delayed',
  trackingCanceled: 'Canceled',
  trackingShowDetails: 'Show details',
  trackingHideDetails: 'Hide details',
  filterMatchAll: 'All',
  filterMatchAny: 'Any',
  filterAddCondition: 'Add condition',
  filterAddGroup: 'Add group',
  filterRemoveCondition: 'Remove condition',
  filterRemoveGroup: 'Remove group',
  filterField: 'Field',
  filterOperator: 'Operator',
  filterValue: 'Value',
  filterFrom: 'From',
  filterTo: 'To',
  filterNoConditions: 'No conditions: every row matches',
  filterOpContains: 'contains',
  filterOpNotContains: "doesn't contain",
  filterOpEquals: 'is',
  filterOpNotEquals: 'is not',
  filterOpStartsWith: 'starts with',
  filterOpEndsWith: 'ends with',
  filterOpGt: 'greater than',
  filterOpGte: 'at least',
  filterOpLt: 'less than',
  filterOpLte: 'at most',
  filterOpBetween: 'between',
  filterOpIn: 'is any of',
  filterOpNotIn: 'is none of',
  filterOpIsTrue: 'is yes',
  filterOpIsFalse: 'is no',
  filterOpIsEmpty: 'is empty',
  filterOpIsNotEmpty: 'is not empty',
  filterOpAfter: 'is after',
  filterOpBefore: 'is before',
  cronExpression: 'Cron expression',
  cronInvalid: 'Not a valid cron expression',
  cronNextRuns: 'Next runs',
  cronFreqMinutes: 'Every few minutes',
  cronFreqHourly: 'Hourly',
  cronFreqDaily: 'Daily',
  cronFreqWeekly: 'Weekly',
  cronFreqMonthly: 'Monthly',
  cronFreqCustom: 'Custom',
  cronEvery: 'Every (minutes)',
  cronMinute: 'Minute',
  cronTime: 'Time',
  cronDayOfMonth: 'Day of the month',
  cronEveryMinute: 'Every minute',
  cronEveryNMinutes: 'Every {n} minutes',
  cronHourlyAt: 'At minute {m} of every hour',
  cronAt: 'At {time}',
  cronEveryNHoursAt: 'Every {n} hours, at minute {m}',
  cronMinutesOfHours: 'At minutes {minutes} of hours {hours}',
  cronOnDaysOfMonth: 'on day {days} of the month',
  cronInMonths: 'in {months}',
  cronRange: '{from} to {to}',
  country: 'Country',
  timeZone: 'Time zone',
  cameraStart: 'Turn on camera',
  cameraStarting: 'Starting camera…',
  cameraCapture: 'Take photo',
  cameraRetake: 'Retake',
  cameraUsePhoto: 'Use photo',
  cameraSwitch: 'Switch camera',
  cameraDenied: 'Camera access was denied. Allow it in the browser to continue.',
  cameraUnavailable: 'No camera available',
  cameraUnsupported: "This browser can't use the camera",
  cameraFailed: "The camera couldn't start",
  qrHint: 'Point the camera at a code',
  qrUnsupported: "This browser can't read codes",
  recorderStart: 'Record',
  recorderStop: 'Stop',
  recorderPause: 'Pause',
  recorderResume: 'Resume',
  recorderDiscard: 'Discard',
  recorderUse: 'Use recording',
  recorderPlay: 'Play',
  recorderPausePlayback: 'Pause',
  recorderRecording: 'Recording',
  micDenied: 'Microphone access was denied. Allow it in the browser to continue.',
  micUnavailable: 'No microphone available',
  micUnsupported: "This browser can't record audio",
  dashGrabbed: 'Picked up {name}. Arrows move it, Shift and arrows resize it, Space drops it, Escape cancels.',
  dashPlaced: '{name}: column {x}, row {y}, {w} by {h}',
  dashDropped: '{name} dropped',
  dashCancelled: 'Move cancelled',
  dashResize: 'Resize',
  diffUnchanged: 'Show {n} unchanged lines',
  diffSplit: 'Side by side',
  diffUnified: 'Unified',
  diffNoChanges: 'No changes',
  notifTitle: 'Notifications',
  notifMarkAllRead: 'Mark all as read',
  notifAll: 'All',
  notifUnread: 'Unread',
  notifEmpty: "You're all caught up",
  notifToday: 'Today',
  notifYesterday: 'Yesterday',
  notifDismiss: 'Dismiss',
  notifMarkRead: 'Mark as read',
  notifMarkUnread: 'Mark as unread',
  timelineShowMore: 'Show {count} more',
  timelineShowLess: 'Show less',
  mediaPlayer: 'Media player',
  mediaPlay: 'Play',
  mediaPause: 'Pause',
  mediaReplay: 'Replay',
  mediaSeekBack: 'Back {seconds} seconds',
  mediaSeekForward: 'Forward {seconds} seconds',
  mediaSeconds: '{seconds} seconds',
  mediaMute: 'Mute',
  mediaUnmute: 'Unmute',
  mediaVolume: 'Volume',
  mediaFullscreen: 'Full screen',
  mediaExitFullscreen: 'Exit full screen',
  mediaPictureInPicture: 'Picture-in-picture',
  mediaSettings: 'Settings',
  mediaSpeed: 'Playback speed',
  mediaSpeedNormal: 'Normal',
  mediaSubtitles: 'Subtitles',
  mediaSubtitlesOff: 'Off',
  mediaQuality: 'Quality',
  mediaQualityAuto: 'Auto',
  mediaLive: 'Live',
  mediaError: 'This media can\'t be played',
  mediaRepeat: 'Repeat',
  mediaRepeatOne: 'Repeat one',
  mediaShuffle: 'Shuffle',
  pdfViewer: 'PDF viewer',
  pdfThumbnails: 'Pages',
  pdfOutline: 'Contents',
  pdfPage: 'Page',
  pdfZoom: 'Zoom',
  pdfZoomIn: 'Zoom in',
  pdfZoomOut: 'Zoom out',
  pdfFitWidth: 'Fit to width',
  pdfFitPage: 'Fit page',
  pdfSearch: 'Find in document',
  pdfSearchPrevious: 'Previous match',
  pdfSearchNext: 'Next match',
  pdfMatchCount: '{current} of {total}',
  pdfNoMatches: 'No matches',
  pdfMore: 'More options',
  pdfRotate: 'Rotate',
  pdfDownload: 'Download',
  pdfPrint: 'Print',
  pdfFullscreen: 'Full screen',
  pdfExitFullscreen: 'Exit full screen',
  pdfPassword: 'This document is password protected',
  pdfPasswordLabel: 'Password',
  pdfWrongPassword: 'Wrong password',
  pdfOpen: 'Open',
  pdfError: 'This PDF can\'t be opened',
  pdfLoading: 'Loading document',
  pdfAnnotate: 'Annotate',
  pdfSelect: 'Select',
  pdfHighlight: 'Highlight',
  pdfNote: 'Note',
  pdfDraw: 'Draw',
  pdfEraser: 'Eraser',
  pdfInkWidth: 'Line width {n} pt',
  pdfColor: 'Color',
  pdfUndo: 'Undo',
  pdfCopy: 'Copy',
  pdfDelete: 'Delete',
  pdfNotePlaceholder: 'Write a note',
  pdfAddComment: 'Add a comment',
  flowCanvas: 'Diagram',
  flowNode: 'node',
  flowEdge: 'Connection from {source} to {target}',
  flowZoomIn: 'Zoom in',
  flowZoomOut: 'Zoom out',
  flowFitView: 'Fit view',
  flowLock: 'Lock',
  flowUnlock: 'Unlock',
  flowUndo: 'Undo',
  flowRedo: 'Redo',
  flowMinimap: 'Mini map',
  flowMoved: '{label} moved',
  flowConnected: 'Connected {source} to {target}',
  flowDeleted: '{count} deleted',
  flowDeleteEdge: 'Delete connection',
  flowDelete: 'Delete',
  ganttChart: 'Gantt chart',
  ganttTask: 'Task',
  ganttStart: 'Start',
  ganttEnd: 'End',
  ganttDuration: 'Duration',
  ganttProgress: 'Progress',
  ganttDays: '{n} d',
  ganttHours: '{n} h',
  ganttMilestone: 'Milestone',
  ganttQuarter: 'Q{n}',
  ganttToday: 'Today',
  ganttZoomIn: 'Zoom in',
  ganttZoomOut: 'Zoom out',
  ganttExpandAll: 'Expand all',
  ganttCollapseAll: 'Collapse all',
  ganttExpand: 'Expand',
  ganttCollapse: 'Collapse',
  ganttUndo: 'Undo',
  ganttRedo: 'Redo',
  ganttScaleHour: 'Hours',
  ganttScaleDay: 'Days',
  ganttScaleWeek: 'Weeks',
  ganttScaleMonth: 'Months',
  ganttScaleQuarter: 'Quarters',
  ganttScaleYear: 'Years',
  ganttMoved: '{name}: {start} to {end}',
  ganttProgressSet: '{name}: {progress}% done',
  ganttLinked: '{from} linked to {to}',
  ganttUnlink: 'Remove dependency',
  ganttDeleted: '{count} deleted',
  ganttDelete: 'Delete',
  ganttReordered: '{name} moved to row {pos}',
  ganttSlack: 'Slack: {n} d',
  ganttCritical: 'Critical',
  ganttBaseline: 'Baseline',
  ganttEmpty: 'No tasks yet',
  ganttResize: 'Resize the task list',
  ganttFit: 'Fit everything',
  ganttShowList: 'Show task list',
  ganttHideList: 'Hide task list',
  timelineResource: 'Resource',
  timelineConflict: 'Overlaps another booking',
  timelineMoved: '{title}: {resource}, {start} to {end}',
  timelineEmpty: 'No resources',
  cropArea: 'Crop area',
  cropRotateLeft: 'Rotate left',
  cropRotateRight: 'Rotate right',
  cropFlip: 'Flip horizontally',
  cropReset: 'Reset',
  cropFree: 'Free',
  drawCanvas: 'Drawing canvas',
  drawTools: 'Drawing tools',
  drawMore: 'More tools',
  drawSelect: 'Select',
  drawPan: 'Pan',
  drawPen: 'Pen',
  drawBrush: 'Brush',
  drawMarker: 'Marker',
  drawHighlighter: 'Highlighter',
  drawEraser: 'Eraser',
  drawStrokeEraser: 'Stroke eraser',
  drawLine: 'Line',
  drawArrow: 'Arrow',
  drawRect: 'Rectangle',
  drawEllipse: 'Ellipse',
  drawText: 'Text',
  drawFill: 'Fill',
  drawColor: 'Color',
  floorPlan: 'Floor plan',
  floorSeats: '{n} seats',
  floorRotate: 'Rotate',
  floorTools: 'Floor plan tools',
  floorMove: 'Move',
  floorDrawWall: 'Wall',
  floorDrawZone: 'Zone',
  floorAddTable: 'Add a table',
  floorAddDecor: 'Add decor',
  floorDuplicate: 'Duplicate',
  floorDelete: 'Delete',
  floorUndo: 'Undo',
  floorRedo: 'Redo',
  floorLabel: 'Label',
  floorSeatsField: 'Seats',
  floorShape: 'Shape',
  floorRound: 'Round',
  floorSquare: 'Square',
  floorLong: 'Long',
  floorAngle: 'Angle',
  floorFlip: 'Flip',
  floorZoomIn: 'Zoom in',
  floorZoomOut: 'Zoom out',
  floorZoomFit: 'Whole plan',
  floorOverlaps: 'Overlaps another table',
  floorSeatN: 'Seat {n}',
  floorDrawShape: 'Zone of any shape',
  floorShapeHint: 'Drag its corners; double-click an edge for a new corner, Delete removes the picked one',
  floorColor: 'Color',
  floorThickness: 'Thickness',
  floorWidth: 'Width',
  floorHeight: 'Height',
  floorMerge: 'Merge tables',
  floorSplit: 'Split',
  floorNothingPicked: 'Pick a table, a zone, a wall or decor to change it',
  floorTablesPicked: '{n} tables picked',
  floorTableN: 'Table {label}',
  floorZone: 'Zone',
  floorWall: 'Wall',
  floorDeleteCorner: 'Delete the corner',
  floorFinishWall: 'Finish the wall',
  floorCancel: 'Cancel',
  floorDecorDoor: 'Door',
  floorDecorWindow: 'Window',
  floorDecorPlant: 'Plant',
  floorDecorColumn: 'Column',
  floorDecorRestroom: 'Restroom',
  floorDecorKitchen: 'Kitchen',
  floorDecorRegister: 'Register',
  floorDecorStairs: 'Stairs',
  floorDecorLabel: 'Text',
  drawCustomColor: 'Custom color',
  drawSize: 'Size',
  drawUndo: 'Undo',
  drawRedo: 'Redo',
  drawDelete: 'Delete selection',
  drawLayers: 'Layers',
  drawLayer: 'Layer {n}',
  drawLayerName: 'Layer name',
  drawAddLayer: 'Add layer',
  drawDeleteLayer: 'Delete layer',
  drawShowLayer: 'Show layer',
  drawHideLayer: 'Hide layer',
  drawLockLayer: 'Lock layer',
  drawUnlockLayer: 'Unlock layer',
  drawLayerUp: 'Move layer up',
  drawLayerDown: 'Move layer down',
  compareBefore: 'Before',
  compareAfter: 'After',
  compareSlider: 'Comparison position',
  cardNumber: 'Card number',
  cardExpiry: 'Expiry (MM/YY)',
  cardCvc: 'CVC',
  cardName: 'Name on card',
  cardInvalidNumber: 'Invalid card number',
  cardInvalidExpiry: 'Invalid or expired date',
  cardInvalidCvc: 'Invalid security code',
  validationRequired: 'This field is required',
  validationInvalid: 'Invalid value',
  validationEmail: 'Enter a valid email address',
  validationUrl: 'Enter a valid URL',
  validationMinLength: 'Enter at least {min} characters',
  validationMaxLength: 'Enter at most {max} characters',
  validationMinItems: 'Choose at least {min}',
  validationMaxItems: 'Choose at most {max}',
  validationMin: 'Must be at least {min}',
  validationMax: 'Must be at most {max}',
  validationPattern: 'Invalid format',
  validationSameAs: 'Values don\'t match',
  keypadDelete: 'Delete',
  keypadClear: 'Clear',
  keypadChange: 'Change',
  keypadRemaining: 'Remaining',
  seatStage: 'Screen',
  seatAvailable: 'Available',
  seatSelected: 'Selected',
  seatOccupied: 'Occupied',
  seatLabel: 'Seat {seat}',
  receiptSubtotal: 'Subtotal',
  receiptTotal: 'Total',
  receiptPaid: 'Paid',
  receiptChange: 'Change',
  configRequired: 'Required',
  configOptional: 'Optional',
  configChooseUpTo: 'Choose up to {n}',
  configChooseAtLeast: 'Choose at least {n}',
  configChooseExactly: 'Choose {n}',
  configUnavailable: 'Unavailable',
  configQuantity: 'Quantity',
  configIncrease: 'Add one',
  configDecrease: 'Remove one',
  availNight: '1 night',
  availNights: '{n} nights',
  availMinNights: 'Minimum stay: {n} nights',
  availCheckIn: 'Check-in',
  availCheckOut: 'Check-out',
  availSelectCheckIn: 'Select the check-in date',
  availSelectCheckOut: 'Select the check-out date',
  availUnavailable: 'Unavailable',
  chartOpen: 'Open',
  chartHigh: 'High',
  chartLow: 'Low',
  chartClose: 'Close',
  chartVolume: 'Volume',
  bookPrice: 'Price',
  bookSize: 'Size',
  bookTotal: 'Total',
  bookSpread: 'Spread',
  mortgagePrice: 'Property price',
  mortgageDown: 'Down payment',
  mortgageRate: 'Interest rate (yearly %)',
  mortgageTerm: 'Term',
  mortgageYears: '{n} years',
  mortgageLoan: 'Loan amount',
  mortgageMonthly: 'Monthly payment',
  mortgageFirstPayment: 'First payment',
  mortgageLastPayment: 'Last payment',
  mortgagePrincipal: 'Principal',
  mortgageInterest: 'Interest',
  mortgageTotal: 'Total paid',
  mortgageSchedule: 'Amortization schedule',
  mortgageYear: 'Year',
  mortgageBalance: 'Balance',
  bodyFront: 'Front',
  bodyBack: 'Back',
  bodyRight: '{part}, right',
  bodyLeft: '{part}, left',
  bodyRear: '{part} (back)',
  bodyHead: 'Head',
  bodyNeck: 'Neck',
  bodyChest: 'Chest',
  bodyAbdomen: 'Abdomen',
  bodyPelvis: 'Pelvis',
  bodyShoulder: 'Shoulder',
  bodyUpperArm: 'Upper arm',
  bodyForearm: 'Forearm',
  bodyHand: 'Hand',
  bodyThigh: 'Thigh',
  bodyKnee: 'Knee',
  bodyLeg: 'Lower leg',
  bodyFoot: 'Foot',
  bodyUpperBack: 'Upper back',
  bodyLowerBack: 'Lower back',
  bodyGlute: 'Buttock',
  bodyCalf: 'Calf',
  odontoTooth: 'Tooth {n}',
  odontoUpper: 'Upper',
  odontoLower: 'Lower',
  odontoMesial: 'Mesial',
  odontoDistal: 'Distal',
  odontoBuccal: 'Buccal',
  odontoLingual: 'Lingual',
  odontoOcclusal: 'Occlusal',
  odontoCaries: 'Caries',
  odontoFilling: 'Filling',
  odontoSealant: 'Sealant',
  odontoCrown: 'Crown',
  odontoRootCanal: 'Root canal',
  odontoImplant: 'Implant',
  odontoMissing: 'Missing',
  odontoExtraction: 'To extract',
  odontoEraser: 'Eraser',
  vitalsNormal: 'Normal range',
  vitalsHigh: 'High',
  vitalsLow: 'Low',
  vitalsNoData: 'No readings',
  quizCheck: 'Check',
  quizNext: 'Next',
  quizFinish: 'Finish',
  quizCorrect: 'Correct!',
  quizIncorrect: 'Not quite',
  quizCorrectAnswer: 'Correct answer: {answer}',
  quizQuestionOf: 'Question {n} of {total}',
  quizScore: '{score} of {total} points',
  quizPassed: 'Passed',
  quizFailed: 'Not passed',
  quizRetry: 'Try again',
  quizTrue: 'True',
  quizFalse: 'False',
  quizSelectAll: 'Select all that apply',
  quizOrderHint: 'Put these in the right order',
  quizMoveUp: 'Move up',
  quizMoveDown: 'Move down',
  quizTypeAnswer: 'Your answer',
  quizTimeLeft: 'Time left',
  quizReview: 'Review answers',
  certTitle: 'Certificate of completion',
  certPresentedTo: 'This certifies that',
  certDate: 'Date',
  certId: 'Certificate ID',
  // Games (MSpinWheel, MRoulette, MRouletteTable, MSlotMachine, MDice, MCoinFlip, MScratchCard, MPlayingCard)
  gameSpin: 'Spin',
  gameSpinning: 'Spinning…',
  gameResult: 'Result: {result}',
  spinWheelLabel: 'Prize wheel',
  rouletteLabel: 'Roulette wheel',
  rouletteResult: '{number} {color}',
  rouletteRed: 'Red',
  rouletteBlack: 'Black',
  rouletteGreen: 'Green',
  rouletteTableLabel: 'Roulette table',
  rouletteColumn: '2 to 1',
  rouletteDozen1: '1st 12',
  rouletteDozen2: '2nd 12',
  rouletteDozen3: '3rd 12',
  rouletteLow: '1–18',
  rouletteHigh: '19–36',
  rouletteEven: 'Even',
  rouletteOdd: 'Odd',
  rouletteOnSpot: '{amount} on it',
  slotMachineLabel: 'Slot machine',
  diceRoll: 'Roll the dice',
  diceRolling: 'Rolling…',
  diceResult: 'Rolled {values} (total {total})',
  diceShowing: 'Dice showing {values}',
  coinFlip: 'Flip the coin',
  coinFlipping: 'Flipping…',
  coinHeads: 'Heads',
  coinTails: 'Tails',
  scratchHint: 'Scratch here',
  scratchReveal: 'Reveal',
  playingCardAce: 'Ace',
  playingCardJack: 'Jack',
  playingCardQueen: 'Queen',
  playingCardKing: 'King',
  playingCardJoker: 'Joker',
  playingCardSpades: 'spades',
  playingCardHearts: 'hearts',
  playingCardDiamonds: 'diamonds',
  playingCardClubs: 'clubs',
  playingCardName: '{rank} of {suit}',
  playingCardFaceDown: 'Face-down card',
  optional: 'Optional',
  copy: 'Copy',
  copied: 'Copied',
  export: 'Export',
  breadcrumb: 'Breadcrumb',
  signaturePad: 'Signature pad',
  plainText: 'Plain text',
  shaderUnsupported: 'Shaders are not supported in this browser.',
  showingRange: 'showing {start}–{end}',
  flowRoleDescription: 'flow diagram',
  pinDigit: 'Digit {index} of {total}',
  editorPlaceholder: 'Start writing...',
  passwordVeryWeak: 'Very weak',
  passwordWeak: 'Weak',
  passwordFair: 'Fair',
  passwordGood: 'Good',
  passwordStrong: 'Strong',
  floorFree: 'Free',
  floorOccupied: 'Occupied',
  floorBillRequested: 'Bill requested',
  floorReserved: 'Reserved',
  ratingValue: '{value} of {max}',
}

export const M3_LOCALE_KEY: InjectionKey<MaybeRef<Partial<M3Locale>>> = Symbol('m3-locale')

/**
 * The locale given to `createM3UI()`, for components rendered outside the app that installed it:
 * `useToast()` and `useNotification()` mount their hosts with an app of their own, where the
 * plugin's `provide` doesn't reach. Inside the user's app the provided locale still wins.
 */
// Wrapped in an object: a shallowRef holding a ref directly gets that ref unwrapped in its type.
const appLocale = shallowRef<{ locale: MaybeRef<Partial<M3Locale>> } | null>(null)

/** @internal Called by `createM3UI()`; not exported from the package. */
/**
 * Fills a locale string's placeholders: `{name}` takes `vars.name`, and a plural block
 * `{count, plural, one {# file} few {# files} other {# files}}` picks the form `Intl.PluralRules` gives for `lang`
 * (`zero`, `one`, `two`, `few`, `many`, `other`, or an exact `=0`), with `#` standing for the number. Strings without
 * a plural block work as before, so a locale only needs them where its grammar does (Polish, Arabic…).
 */
export function formatMessage(template: string, vars: Record<string, string | number> = {}, lang = 'en'): string {
  let out = ''
  let i = 0
  while (i < template.length) {
    const open = template.indexOf('{', i)
    if (open < 0) { out += template.slice(i); break }
    out += template.slice(i, open)
    const close = matchingBrace(template, open)
    if (close < 0) { out += template.slice(open); break }
    const inner = template.slice(open + 1, close)
    const plural = /^\s*(\w+)\s*,\s*plural\s*,(.*)$/s.exec(inner)
    if (plural) out += pluralForm(plural[1]!, plural[2]!, vars, lang)
    else {
      const name = inner.trim()
      out += name in vars ? String(vars[name]) : template.slice(open, close + 1)
    }
    i = close + 1
  }
  return out
}

function matchingBrace(s: string, open: number) {
  let depth = 0
  for (let k = open; k < s.length; k++) {
    if (s[k] === '{') depth++
    else if (s[k] === '}' && --depth === 0) return k
  }
  return -1
}

const pluralRules = new Map<string, Intl.PluralRules>()
function pluralForm(name: string, body: string, vars: Record<string, string | number>, lang: string) {
  const raw = vars[name]
  const n = typeof raw === 'number' ? raw : Number(raw)
  const forms = new Map<string, string>()
  const re = /\s*(=\d+|\w+)\s*\{/g
  let m: RegExpExecArray | null
  while ((m = re.exec(body))) {
    const start = m.index + m[0].length - 1
    const end = matchingBrace(body, start)
    if (end < 0) break
    forms.set(m[1]!, body.slice(start + 1, end))
    re.lastIndex = end + 1
  }
  let rules = pluralRules.get(lang)
  if (!rules) {
    try { rules = new Intl.PluralRules(lang) } catch { rules = new Intl.PluralRules('en') }
    pluralRules.set(lang, rules)
  }
  const text = forms.get(`=${n}`) ?? forms.get(Number.isNaN(n) ? 'other' : rules.select(n)) ?? forms.get('other') ?? ''
  // Inner placeholders ({name} inside a form) are filled too; # is the number, grouped as the language writes it
  // ("1,200", "1.200") when given as a number, as given otherwise
  const shown = typeof raw === 'number' ? formatNumber(raw, lang) : String(raw ?? '')
  return formatMessage(text.replace(/#/g, shown), vars, lang)
}

function formatNumber(n: number, lang: string) {
  try { return n.toLocaleString(lang) } catch { return n.toLocaleString('en') }
}

export function __setAppLocale(locale: MaybeRef<Partial<M3Locale>> | null) {
  appLocale.value = locale ? { locale } : null
}

export function useLocale(): M3Locale {
  const provided = inject(M3_LOCALE_KEY, null)
  const locale = reactive({ ...defaultLocale }) as M3Locale

  watchEffect(() => {
    Object.assign(locale, defaultLocale, toValue(provided ?? appLocale.value?.locale ?? {}))
  })

  return locale
}
