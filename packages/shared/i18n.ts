import type { AppLanguage, CompanionState } from './types.ts';

export interface Translations {
  brandName: string;
  brandTagline: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  welcomeCtaStart: string;
  welcomeCtaInstant: string;
  welcomeCtaLogin: string;
  freeTierBadgeNote: string;
  navHome: string;
  navTextChat: string;
  navVoiceChat: string;
  navHistory: string;
  navMemory: string;
  navSettings: string;
  navAccount: string;
  navDevices: string;
  navHealth: string;
  registerTitle: string;
  loginTitle: string;
  verifyOtpTitle: string;
  forgotPasswordTitle: string;
  emailLabel: string;
  passwordLabel: string;
  newPasswordLabel: string;
  currentPasswordLabel: string;
  preferredNameLabel: string;
  displayNameLabel: string;
  bioLabel: string;
  otpLabel: string;
  registerBtn: string;
  loginBtn: string;
  verifyOtpBtn: string;
  resendOtpBtn: string;
  forgotPasswordLink: string;
  sendResetOtpBtn: string;
  resetPasswordBtn: string;
  signOutBtn: string;
  homeGreeting: string;
  homeSubtitle: string;
  quickTextChat: string;
  quickVoiceChat: string;
  quickContinueLast: string;
  stateLabels: Record<CompanionState, string>;
  composerPlaceholder: string;
  sendBtn: string;
  switchToVoice: string;
  switchToText: string;
  startMic: string;
  muteMic: string;
  endVoiceSession: string;
  interruptSpeaking: string;
  autoReadToggle: string;
  listenBtn: string;
  copyBtn: string;
  copied: string;
  newConversationBtn: string;
  historyEmpty: string;
  deleteBtn: string;
  editBtn: string;
  saveBtn: string;
  cancelBtn: string;
  memoryConsentTitle: string;
  memoryConsentApprove: string;
  memoryConsentDismiss: string;
  memoryDisabledNote: string;
  exportBackupBtn: string;
  quotaExceededTitle: string;
  quotaExceededDesc: string;
  signOutAllDevicesBtn: string;
  offlineBanner: string;
  speakingTitle: string;
  listeningTitle: string;
  thinkingTitle: string;
  idleTitle: string;
  viewFullReply: string;
  hideFullReply: string;
  composerVoiceOrText: string;
  tabChat: string;
  tabDiscover: string;
  tabMore: string;
  defaultCompanionGreeting: string;
  liveThinkingReply: string;
}

export const I18N: Record<AppLanguage, Translations> = {
  ar: {
    brandName: 'رفيق AI',
    brandTagline: 'رفيقك الذكي المجاني بالكامل',
    welcomeTitle: 'تحدّث مع رفيقك الذكي بالصوت والكتابة، مجاناً وبخصوصية تامة',
    welcomeSubtitle:
      'رفيق ذكاء اصطناعي هادئ ومتفهّم يعمل بالكامل على الخطط المجانية والأدوات مفتوحة المصدر: متصفحك للصوت، Gemini ضمن حصته المجانية أو Ollama محلياً، وPostgreSQL مجاني.',
    welcomeCtaStart: 'إنشاء حساب مجاني',
    welcomeCtaInstant: 'تحدث مع رفيق الآن',
    welcomeCtaLogin: 'تسجيل الدخول',
    freeTierBadgeNote: 'صفر اشتراكات مدفوعة · لا يطلب بطاقة بنكية · تحكم كامل في ذاكرتك',
    navHome: 'الرئيسية',
    navTextChat: 'المحادثة الكتابية',
    navVoiceChat: 'المحادثة الصوتية',
    navHistory: 'سجل المحادثات',
    navMemory: 'الذاكرة الشخصية',
    navSettings: 'إعدادات التطبيق',
    navAccount: 'إعدادات الحساب',
    navDevices: 'الأجهزة والجلسات',
    navHealth: 'الاستهلاك والصحة',
    registerTitle: 'إنشاء حساب جديد',
    loginTitle: 'تسجيل الدخول إلى رفيق',
    verifyOtpTitle: 'تأكيد البريد الإلكتروني برمز التحقق',
    forgotPasswordTitle: 'استعادة كلمة المرور',
    emailLabel: 'البريد الإلكتروني',
    passwordLabel: 'كلمة المرور',
    newPasswordLabel: 'كلمة المرور الجديدة',
    currentPasswordLabel: 'كلمة المرور الحالية',
    preferredNameLabel: 'الاسم المفضّل (ليناديك به رفيق)',
    displayNameLabel: 'الاسم الكامل',
    bioLabel: 'نبذة شخصية مختصرة',
    otpLabel: 'رمز التحقق المكوّن من 6 أرقام',
    registerBtn: 'إنشاء الحساب وإرسال الرمز',
    loginBtn: 'دخول',
    verifyOtpBtn: 'تفعيل الحساب',
    resendOtpBtn: 'إعادة إرسال الرمز',
    forgotPasswordLink: 'نسيت كلمة المرور؟',
    sendResetOtpBtn: 'إرسال رمز الاستعادة',
    resetPasswordBtn: 'تعيين كلمة المرور الجديدة',
    signOutBtn: 'تسجيل الخروج',
    homeGreeting: 'أهلاً بك يا',
    homeSubtitle: 'اختر أسلوب التواصل المريح لك الآن — يمكنك التبديل بين الصوت والكتابة في أي لحظة.',
    quickTextChat: 'بدء محادثة كتابية',
    quickVoiceChat: 'بدء محادثة صوتية مباشرة',
    quickContinueLast: 'متابعة آخر محادثة',
    stateLabels: {
      idle: 'جاهز للمحادثة',
      listening: 'يستمع إليك الآن',
      thinking: 'يفكّر في الرد...',
      speaking: 'رفيقك يتحدث',
      error: 'تنبيه في الصوت',
    },
    composerPlaceholder: 'اكتب رسالتك لرفيق باللغة العربية أو الإنجليزية...',
    sendBtn: 'إرسال',
    switchToVoice: 'تحويل إلى صوت',
    switchToText: 'تحويل إلى كتابة',
    startMic: 'ابدأ التحدث',
    muteMic: 'كتم الميكروفون',
    endVoiceSession: 'إنهاء الجلسة الصوتية',
    interruptSpeaking: 'مقاطعة / إيقاف الصوت',
    autoReadToggle: 'قراءة الردود صوتياً تلقائياً',
    listenBtn: 'استماع',
    copyBtn: 'نسخ',
    copied: 'تم النسخ',
    newConversationBtn: 'محادثة جديدة',
    historyEmpty: 'لا توجد محادثات محفوظة بعد.',
    deleteBtn: 'حذف',
    editBtn: 'تعديل',
    saveBtn: 'حفظ',
    cancelBtn: 'إلغاء',
    memoryConsentTitle: 'هل تود أن يتذكر رفيق هذه المعلومة عنك؟',
    memoryConsentApprove: 'موافقة وحفظ',
    memoryConsentDismiss: 'تجاهل',
    memoryDisabledNote: 'الذاكرة الشخصية معطّلة حالياً من إعداداتك.',
    exportBackupBtn: 'تصدير نسخة احتياطية (JSON)',
    quotaExceededTitle: 'تم الوصول إلى حد الحصة المجانية اليومية',
    quotaExceededDesc:
      'لحمايتك من أي رسوم غير متوقعة، يتوقف الطلب السحابي عند امتلاء الحصة المجانية. يمكنك الانتظار لتجدد الحصة غداً أو التحويل إلى Ollama المحلي المجاني.',
    signOutAllDevicesBtn: 'تسجيل الخروج من جميع الأجهزة',
    offlineBanner: 'أنت غير متصل بالإنترنت حالياً. بعض الميزات السحابية بانتظار عودة الشبكة.',
    speakingTitle: 'رفيقك يتحدث',
    listeningTitle: 'رفيق يستمع إليك',
    thinkingTitle: 'رفيق يفكّر في الرد...',
    idleTitle: 'جاهز للمحادثة',
    viewFullReply: 'عرض الرد الكامل',
    hideFullReply: 'العودة للواجهة الصوتية',
    composerVoiceOrText: 'أكتب رسالة أو تحدث...',
    tabChat: 'محادثة',
    tabDiscover: 'اكتشاف',
    tabMore: 'المزيد',
    defaultCompanionGreeting: 'أنا بأفضل حال، شكراً لتواصلك.. كيف يمكنني مساعدتك اليوم؟',
    liveThinkingReply: 'رفيق يستمع ويفكّر في أفضل رد لك الآن...',
  },
  en: {
    brandName: 'Rafiq AI',
    brandTagline: '100% Free-Tier AI Companion',
    welcomeTitle: 'Talk or type with your personal AI companion, free and private',
    welcomeSubtitle:
      'A calm, thoughtful AI friend built exclusively with free-tier and open-source technology: browser Web Speech voice, Gemini free tier or local Ollama, and free PostgreSQL.',
    welcomeCtaStart: 'Create Free Account',
    welcomeCtaInstant: 'Talk to Rafiq Now',
    welcomeCtaLogin: 'Sign In',
    freeTierBadgeNote: 'Zero paid subscriptions · No credit card required · Consent-first memory',
    navHome: 'Home',
    navTextChat: 'Text Chat',
    navVoiceChat: 'Voice Chat',
    navHistory: 'History',
    navMemory: 'Personal Memory',
    navSettings: 'App Settings',
    navAccount: 'Account',
    navDevices: 'Devices & Sessions',
    navHealth: 'Usage & Health',
    registerTitle: 'Create Your Free Account',
    loginTitle: 'Sign In to Rafiq AI',
    verifyOtpTitle: 'Verify Email with 6-Digit Code',
    forgotPasswordTitle: 'Recover Password',
    emailLabel: 'Email Address',
    passwordLabel: 'Password',
    newPasswordLabel: 'New Password',
    currentPasswordLabel: 'Current Password',
    preferredNameLabel: 'Preferred Name',
    displayNameLabel: 'Full Name',
    bioLabel: 'Short Bio',
    otpLabel: '6-Digit Verification Code',
    registerBtn: 'Register & Send Code',
    loginBtn: 'Sign In',
    verifyOtpBtn: 'Verify Account',
    resendOtpBtn: 'Resend Code',
    forgotPasswordLink: 'Forgot password?',
    sendResetOtpBtn: 'Send Recovery Code',
    resetPasswordBtn: 'Set New Password',
    signOutBtn: 'Sign Out',
    homeGreeting: 'Welcome back,',
    homeSubtitle: 'Choose how you want to talk today — switch freely between voice and text in one context.',
    quickTextChat: 'Start Text Chat',
    quickVoiceChat: 'Start Voice Conversation',
    quickContinueLast: 'Resume Last Conversation',
    stateLabels: {
      idle: 'Ready to talk',
      listening: 'Listening to you',
      thinking: 'Thinking...',
      speaking: 'Rafiq is speaking',
      error: 'Voice notice',
    },
    composerPlaceholder: 'Write a message to Rafiq in Arabic or English...',
    sendBtn: 'Send',
    switchToVoice: 'Switch to Voice',
    switchToText: 'Switch to Text',
    startMic: 'Start Speaking',
    muteMic: 'Mute Microphone',
    endVoiceSession: 'End Voice Session',
    interruptSpeaking: 'Interrupt / Stop Audio',
    autoReadToggle: 'Auto-read replies aloud',
    listenBtn: 'Listen',
    copyBtn: 'Copy',
    copied: 'Copied',
    newConversationBtn: 'New Conversation',
    historyEmpty: 'No conversations saved yet.',
    deleteBtn: 'Delete',
    editBtn: 'Edit',
    saveBtn: 'Save',
    cancelBtn: 'Cancel',
    memoryConsentTitle: 'Would you like Rafiq to remember this about you?',
    memoryConsentApprove: 'Approve & Save',
    memoryConsentDismiss: 'Dismiss',
    memoryDisabledNote: 'Personal memory is currently paused in your settings.',
    exportBackupBtn: 'Export JSON Backup',
    quotaExceededTitle: 'Free-Tier Daily Quota Reached',
    quotaExceededDesc:
      'To guarantee zero billing surprises, cloud requests pause once the daily free-tier budget is reached. Wait for reset tomorrow or switch to local Ollama.',
    signOutAllDevicesBtn: 'Sign Out All Devices',
    offlineBanner: 'You appear to be offline. Cloud features will resume once reconnected.',
    speakingTitle: 'Rafiq is speaking',
    listeningTitle: 'Rafiq is listening',
    thinkingTitle: 'Thinking...',
    idleTitle: 'Ready to talk',
    viewFullReply: 'View Full Reply',
    hideFullReply: 'Back to Voice Stage',
    composerVoiceOrText: 'Type a message or speak...',
    tabChat: 'Chat',
    tabDiscover: 'Discover',
    tabMore: 'More',
    defaultCompanionGreeting: 'I am doing well, thanks for asking. How can I help you today?',
    liveThinkingReply: 'Rafiq is thinking through the best reply for you...',
  },
};

