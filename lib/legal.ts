// DRAFT texts for the closed beta. Have a lawyer review them before a public launch.
export const CONTACT_EMAIL = "contact@spotme.example"; // TODO: replace with your real address

type Doc = { title: string; sections: { h: string; p: string }[] };

export const DOCS: Record<string, Doc> = {
  guidelines: {
    title: "Community Guidelines",
    sections: [
      { h: "Be real", p: "Use your own name and recent photos of yourself. No fake profiles, no impersonation, and no one under 18." },
      { h: "Be respectful", p: "No harassment, hate, threats, bullying or unwanted sexual messages. If someone says no, stop." },
      { h: "Keep it clean", p: "No nudity or sexual content, no violence, and no illegal content in photos, bios or chats." },
      { h: "No spam or scams", p: "No selling, promoting, asking for money, or pushing people to other apps." },
      { h: "Stay safe", p: "Meet at a gym or another public place, tell a friend where you’re going, and leave if anything feels wrong." },
      { h: "What happens if you break the rules", p: `We remove content and suspend or ban accounts, with zero tolerance for harassment and underage users. Use Report or Block on any profile or chat. Contact: ${CONTACT_EMAIL}.` },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    sections: [
      { h: "Who we are", p: `SpotMe helps people find gym buddies. For questions about your data, contact ${CONTACT_EMAIL}.` },
      { h: "What we collect", p: "Your email address, first name, birth date, photos, bio, training goals and schedule, home gym, approximate location, messages, planned workouts, swipes and matches, optional music preferences, and the reports and support messages you send us." },
      { h: "Why we use it", p: "To create your account, show you to compatible people nearby, let matched people chat and plan workouts, keep the community safe, and fix problems. Your exact birth date is never shown to others, only your age. Your exact location is never shown to others, only a rounded distance." },
      { h: "Who sees it", p: "Other users see your profile details, photos and distance. We use Supabase to store data and host the service, a static web host to serve the app, and the OpenStreetMap-based Photon service to search for gyms. We do not sell your data and we show no ads." },
      { h: "How long we keep it", p: "Until you delete your account. Planned workouts are deleted automatically one week after their date. When you delete your account, your profile, photos, messages, matches and workouts are permanently removed." },
      { h: "Your rights", p: `You can access, correct, export or delete your data, and object to or restrict how we use it. Most of this is available in the app (Profile and Settings). For anything else, contact ${CONTACT_EMAIL}. You may also complain to your national data protection authority.` },
      { h: "Age", p: "SpotMe is only for people aged 18 or over." },
    ],
  },
  cookies: {
    title: "Cookie Policy",
    sections: [
      { h: "What we store", p: "In the web version, SpotMe stores a small amount of data in your browser (local storage) to keep you signed in and to remember your chosen theme. These are strictly necessary for the app to work." },
      { h: "What we do not use", p: "We do not use advertising cookies, tracking pixels or third-party analytics." },
      { h: "Control", p: "You can clear this data any time in your browser settings. You will then be signed out." },
    ],
  },
  terms: {
    title: "Terms of Service",
    sections: [
      { h: "Using SpotMe", p: "You must be 18 or older and provide accurate information. One person, one account. You are responsible for what you post and send." },
      { h: "Behaviour", p: "No harassment, hate, threats, spam, nudity, scams, impersonation or illegal content. We may remove content or suspend accounts that break these rules. Use the report and block tools if someone makes you uncomfortable." },
      { h: "Meeting in person", p: "SpotMe does not verify users. Meet in public places such as gyms, tell someone where you are going, and trust your instincts. You meet other users at your own risk." },
      { h: "Training safety", p: "SpotMe does not give medical or coaching advice. Exercise at your own risk and check with a professional if unsure." },
      { h: "The service", p: "SpotMe is provided as is during the beta and may change, break or be reset. To the extent allowed by law we are not liable for losses from using it." },
      { h: "Ending", p: "You can delete your account at any time in Settings. We can suspend or remove accounts that break these terms." },
      { h: "Law", p: "These terms are governed by the law of the Republic of Slovenia. TODO: confirm with a lawyer." },
    ],
  },
  licenses: {
    title: "Licenses",
    sections: [
      { h: "Map data", p: "Gym search uses data © OpenStreetMap contributors (ODbL) via the Photon geocoder by Komoot." },
      { h: "Open-source software", p: "SpotMe is built with React, React Native, React Native Web, Expo, Supabase JS, and PostgreSQL/PostGIS. Each is open source under its own license (mostly MIT or Apache 2.0)." },
    ],
  },
};
