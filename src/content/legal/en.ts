import type { LegalContent } from './types';

export const legalContentEn: LegalContent = {
  terms: {
    title: 'Terms of Service',
    updated: '2026-12-09',
    intro:
      'These Terms of Service ("Terms") govern your access to and use of MP3 Downloader (the "Service"). By using the Service, you agree to these Terms. If you do not agree, do not use the Service.',
    sections: [
      {
        heading: '1. What MP3 Downloader does',
        paragraphs: [
          'MP3 Downloader converts the audio track of a single YouTube video into an MP3 or M4A file. Before a download is allowed, the Service reads the license metadata that YouTube publishes for the video. If YouTube reports the video as Creative Commons Attribution (CC BY), the download may proceed. If it does not, the download may proceed only after you affirm that you own the content or have the rights holder\u2019s permission.',
          'MP3 Downloader is not a YouTube downloader for arbitrary content, is not affiliated with YouTube or Google, and does not provide tools to bypass technical protection measures, paywalls, geoblocks, or access controls.'
        ]
      },
      {
        heading: '2. Permitted content',
        paragraphs: [
          'You may use the Service only for the following content:',
        ],
        bullets: [
          'Videos that YouTube identifies as Creative Commons Attribution (CC BY), provided you comply with the attribution requirements of that license.',
          'Videos that you own, or for which you have obtained explicit permission from the rights holder to download and use the audio.',
          'Public or unlisted YouTube videos that are no longer than 20 minutes and are not part of a playlist.'
        ]
      },
      {
        heading: '3. Your responsibilities and representations',
        paragraphs: [
          'You are solely responsible for the content you submit and for how you use any file you obtain. By using the Service, you represent and warrant that:',
        ],
        bullets: [
          'You have the legal right to download and use the content, either because it is licensed under CC BY or because you own it or have the rights holder\u2019s permission.',
          'Your use complies with copyright law, neighboring rights, database rights, and any other applicable law in your jurisdiction.',
          'Your use complies with YouTube\u2019s Terms of Service and any license terms attached to the video.',
          'You will preserve attribution, license notices, and source information embedded in the file and will not misrepresent the origin of the content.',
          'All information you provide to the Service is accurate and not misleading.'
        ]
      },
      {
        heading: '4. Ownership confirmation and logging',
        paragraphs: [
          'When a video is not reported as CC BY, the Service requires you to check a box confirming that you own the content or have the rights holder\u2019s permission. That confirmation is not a legal opinion and does not transfer any rights. It is a representation made by you.',
          'For legal compliance and abuse prevention, the Service records the time of the confirmation, the video identifier, the license metadata, and a one-way HMAC hash of your IP address. The raw IP address is not stored in the confirmation log. Confirmation records may be disclosed if required by law or to respond to a legal claim.'
        ]
      },
      {
        heading: '5. Prohibited uses',
        paragraphs: ['You must not use the Service to:'],
        bullets: [
          'Download copyrighted material without a CC BY license, ownership, or the rights holder\u2019s permission.',
          'Circumvent age restrictions, paywalls, geoblocks, DRM, or any other access control.',
          'Download playlists, live streams, premieres, or videos longer than 20 minutes.',
          'Use bots, scrapers, or automated tools to submit bulk requests, or attempt to evade rate limits, captchas, or other safeguards.',
          'Upload or transmit malware, unlawful material, or content that violates the rights of others.',
          'Resell, sublicense, or provide the Service as a bulk download API without a separate written agreement.',
          'Interfere with the Service, its infrastructure, or other users, or attempt to gain unauthorized access.'
        ]
      },
      {
        heading: '6. Downloads and temporary storage',
        paragraphs: [
          'Converted files are stored temporarily on the Service\u2019s infrastructure and made available through a private, unguessable link. Files are automatically deleted approximately 30 minutes after creation. We do not maintain an archive of downloaded media. Links may stop working earlier if a file is removed for operational, security, or legal reasons.',
          'The Service may impose limits, including a 20-minute maximum duration, a 250 MB maximum file size, and a limit of five downloads per IP address per hour. Limits may change to protect the Service or comply with the law.'
        ]
      },
      {
        heading: '7. Intellectual property',
        paragraphs: [
          'The Service\u2019s software, design, and branding are owned by the operator or its licensors and are protected by intellectual property laws. These Terms do not grant you any rights in the Service except the limited right to use it as described here.',
          'Downloaded content remains the property of its respective rights holders. Creative Commons licenses apply according to their terms. Nothing in these Terms grants you rights to content that you did not already have.'
        ]
      },
      {
        heading: '8. Copyright complaints',
        paragraphs: [
          'We respond to valid copyright complaints. If you believe content processed through the Service infringes your rights, follow the process on our Copyright / DMCA page. We may remove or disable access to material, suspend repeat infringers, and preserve relevant records.'
        ]
      },
      {
        heading: '9. Disclaimer of warranties',
        paragraphs: [
          'The Service is provided "as is" and "as available," without warranties of any kind, whether express, implied, or statutory, including merchantability, fitness for a particular purpose, non-infringement, and uninterrupted or error-free operation.',
          'License metadata is supplied by YouTube and can change or be incomplete. We do not guarantee that a video\u2019s license is accurate, current, or sufficient for your intended use. You must independently verify your rights before using any content.'
        ]
      },
      {
        heading: '10. Limitation of liability',
        paragraphs: [
          'To the maximum extent permitted by law, the operator, its affiliates, directors, employees, and agents will not be liable for indirect, incidental, special, consequential, exemplary, or punitive damages, or for lost profits, revenue, data, goodwill, or opportunity, arising from or related to your use of the Service.',
          'To the maximum extent permitted by law, the operator\u2019s total aggregate liability for all claims relating to the Service will not exceed the greater of (a) the amount you paid to use the Service in the twelve months before the claim, or (b) USD 50. Some jurisdictions do not allow certain limitations, so parts of this section may not apply to you.'
        ]
      },
      {
        heading: '11. Indemnity',
        paragraphs: [
          'You agree to defend, indemnify, and hold harmless the operator and its affiliates, directors, employees, and agents from and against any claims, damages, losses, liabilities, costs, and expenses (including reasonable legal fees) arising out of or related to your content, your use of the Service, your breach of these Terms, or your violation of any law or third-party right.'
        ]
      },
      {
        heading: '12. Suspension and termination',
        paragraphs: [
          'We may suspend or terminate access to the Service at any time, with or without notice, if we believe you have violated these Terms, created legal or security risk, or abused the Service. You may stop using the Service at any time. Sections that by their nature should survive termination, including intellectual property, disclaimers, liability, and indemnity, will survive.'
        ]
      },
      {
        heading: '13. Changes to the Service or Terms',
        paragraphs: [
          'We may modify the Service or these Terms. Material changes will be reflected by updating the date at the top of this page. Continued use after changes take effect constitutes acceptance of the revised Terms. If you do not agree, stop using the Service.'
        ]
      },
      {
        heading: '14. Governing law and disputes',
        paragraphs: [
          'These Terms are governed by the laws of Georgia, excluding its conflict-of-law rules. Subject to mandatory consumer-protection rules, the courts of Tbilisi, Georgia, will have exclusive jurisdiction over disputes arising from these Terms or the Service. Before filing a claim, you agree to contact us through the Copyright / DMCA page and attempt to resolve the dispute informally for at least 30 days.'
        ]
      },
      {
        heading: '15. Contact',
        paragraphs: [
          'Questions about these Terms, legal notices, and copyright complaints should be sent through the contact details on our Copyright / DMCA page. Include enough information for us to identify you and your request.'
        ]
      }
    ]
  },
  privacy: {
    title: 'Privacy Policy',
    updated: '2026-12-09',
    intro:
      'This Privacy Policy explains what MP3 Downloader collects, why we collect it, how long we keep it, and the choices you have. We designed the Service to collect as little personal data as possible.',
    sections: [
      {
        heading: '1. Controller and scope',
        paragraphs: [
          'MP3 Downloader is operated by the MP3 Downloader operator ("we," "us"). This policy applies to the website, API, and download service. It does not apply to YouTube or other third-party services you use. The operator\u2019s contact details are available on the Copyright / DMCA page.'
        ]
      },
      {
        heading: '2. Data we collect',
        bullets: [
          'Video URLs and metadata: the YouTube link you submit, video ID, title, channel name, duration, thumbnail, and license information. This is needed to check eligibility and create the download.',
          'Download preferences: format (MP3 or M4A) and bitrate.',
          'Technical data: IP address (used transiently to enforce rate limits and, if you confirm ownership/permission, stored only as a one-way HMAC hash), user-agent hash, timestamps, request paths, and error information.',
          'Ownership confirmation records: the confirmation, timestamp, video ID, license metadata, and hashed IP address. We do not store your raw IP address in this record.',
          'Temporary files: the converted audio file and a small metadata record, deleted approximately 30 minutes after creation.',
          'DMCA notices: your name, email, organization (optional), the reported URL, the description of your rights, additional details, and your electronic signature.',
          'Local browser storage: your theme preference and language preference may be stored in your browser. These are not sent to us as tracking data.'
        ]
      },
      {
        heading: '3. Why we use data and legal bases',
        bullets: [
          'To provide the Service (checking licenses, queuing downloads, converting audio, serving files): performance of a contract or steps taken at your request (GDPR Art. 6(1)(b)).',
          'To prevent abuse, enforce rate limits, and secure the Service: our legitimate interests in protecting the Service and other users (Art. 6(1)(f)).',
          'To record ownership/permission confirmations and respond to legal claims: our legitimate interests and compliance with legal obligations (Art. 6(1)(c) and (f)).',
          'To respond to copyright notices: compliance with legal obligations and our legitimate interests (Art. 6(1)(c) and (f)).',
          'To show advertising, if enabled: your consent where required by law (Art. 6(1)(a)). Advertising is disabled by default.'
        ]
      },
      {
        heading: '4. Retention',
        bullets: [
          'Converted audio files: approximately 30 minutes, then automatically deleted.',
          'Download previews and license checks: up to 30 minutes.',
          'Rate-limit counters: up to 1 hour.',
          'Ownership confirmation records: up to 24 months, unless a longer period is required for a legal claim or by law.',
          'DMCA notices: up to 3 years after resolution, to document our response and comply with repeat-infringer obligations.',
          'Server error logs: up to 30 days, unless needed for security investigations.',
          'Redis queue records: up to 24 hours after job completion; failed-job records up to 24 hours.'
        ]
      },
      {
        heading: '5. Sharing and processors',
        paragraphs: [
          'We do not sell personal data. We share limited data with service providers who help us run the Service:',
        ],
        bullets: [
          'Hosting and infrastructure providers that store the application, queue, and temporary files.',
          'Cloudflare Turnstile, which verifies that a request comes from a human. Cloudflare receives technical signals and your IP address as part of that check.',
          'YouTube/Google, when our server fetches video metadata or streams audio. YouTube receives requests from our server, not directly from your browser, for those operations.',
          'An email provider, if configured, to deliver DMCA notices to the operator.',
          'Advertising providers, only if advertising is enabled and, where required, only with your consent.',
          'Authorities or third parties when required by law, to enforce our Terms, or to protect rights and safety.'
        ]
      },
      {
        heading: '6. International transfers',
        paragraphs: [
          'Our providers may process data in countries other than yours. Where required, we rely on appropriate safeguards such as the European Commission\u2019s Standard Contractual Clauses or an adequacy decision. You can contact us for more information about the safeguards used.'
        ]
      },
      {
        heading: '7. Your rights',
        paragraphs: [
          'Depending on your location, you may have the right to access, correct, delete, restrict, or object to processing of your personal data, to receive a portable copy, and to withdraw consent at any time. To exercise a right, contact us through the Copyright / DMCA page. We may need to verify your identity. You also have the right to complain to your local data-protection authority.'
        ]
      },
      {
        heading: '8. Cookies and local storage',
        paragraphs: [
          'The Service uses browser local storage for your theme and language preferences. We do not use analytics or advertising cookies by default. If advertising is enabled, third-party advertising providers such as Google AdSense may set cookies or use similar technologies; where required, the operator must obtain consent through an appropriate consent-management platform and update this policy.'
        ]
      },
      {
        heading: '9. Security',
        paragraphs: [
          'We use HTTPS in production, strict security headers, rate limiting, captcha verification, hashed IP storage, unguessable download tokens, and automatic file deletion. No method of transmission or storage is perfectly secure; we cannot guarantee absolute security.'
        ]
      },
      {
        heading: '10. Children',
        paragraphs: [
          'The Service is not directed to children under 16, and we do not knowingly collect personal data from children. If you believe a child has provided personal data, contact us so we can delete it.'
        ]
      },
      {
        heading: '11. Changes',
        paragraphs: [
          'We may update this policy. The "last updated" date at the top shows the current version. Material changes will be highlighted on this page. Continued use after the effective date means you acknowledge the updated policy.'
        ]
      },
      {
        heading: '12. Contact',
        paragraphs: [
          'For privacy questions or requests, use the contact details on the Copyright / DMCA page. Please include "Privacy request" in the subject so we can route it correctly.'
        ]
      }
    ]
  },
  dmca: {
    title: 'Copyright & DMCA Policy',
    updated: '2026-12-09',
    intro:
      'MP3 Downloader respects intellectual property rights and expects users to do the same. This page explains how to report allegedly infringing material and how we handle notices. It applies to content processed through MP3 Downloader, not to content hosted on YouTube.',
    sections: [
      {
        heading: '1. Designated contact',
        paragraphs: [
          'Send copyright notices through the form on this page or to the email address shown in the contact section. Include "DMCA notice" in the subject line. Notices should be sent only by the copyright owner or a person authorized to act on the owner\u2019s behalf.'
        ]
      },
      {
        heading: '2. Information required in a notice',
        paragraphs: ['A valid notice must include substantially all of the following:'],
        bullets: [
          'Identification of the copyrighted work or works you believe have been infringed.',
          'Identification of the material you believe is infringing, including the exact URL and enough detail for us to locate it.',
          'Your name, mailing address, telephone number, and email address.',
          'A statement that you have a good-faith belief that the disputed use is not authorized by the copyright owner, its agent, or the law.',
          'A statement, under penalty of perjury, that the information in the notice is accurate and that you are the copyright owner or authorized to act on the owner\u2019s behalf.',
          'Your physical or electronic signature.'
        ]
      },
      {
        heading: '3. What happens after a notice',
        paragraphs: [
          'We review notices for completeness and validity. If a notice is valid, we will remove or disable access to the identified material as soon as reasonably practicable, typically within 5 business days. Because MP3 Downloader automatically deletes converted files after approximately 30 minutes, the material may already be gone. We may preserve relevant records and notify the affected user where appropriate.',
          'We may decline requests that are incomplete, abusive, overbroad, or that target content we are not hosting. We are not a hosting platform for YouTube videos and cannot remove content from YouTube; contact YouTube for that.'
        ]
      },
      {
        heading: '4. Counter-notices',
        paragraphs: [
          'If you believe material was removed by mistake or misidentification, you may send a counter-notice to the same contact. Include your name, address, telephone number, email address, identification of the removed material and its prior location, a statement under penalty of perjury that you have a good-faith belief the material was removed as a result of mistake or misidentification, your consent to the jurisdiction of a competent court, and your physical or electronic signature.',
          'We may forward a valid counter-notice to the original complainant. We may restore material if the complainant does not notify us of legal action within the time required by applicable law.'
        ]
      },
      {
        heading: '5. Repeat infringers',
        paragraphs: [
          'We maintain a policy of terminating, in appropriate circumstances, access for users who repeatedly infringe copyright. We may also suspend access for a single serious violation. Hashed IP addresses and confirmation records may be used to identify repeated abuse, subject to our Privacy Policy.'
        ]
      },
      {
        heading: '6. Misrepresentation',
        paragraphs: [
          'Knowingly making a material misrepresentation in a notice or counter-notice may expose you to liability for damages, including costs and attorneys\u2019 fees, under applicable law. Do not submit a notice for content you do not own or are not authorized to enforce.'
        ]
      },
      {
        heading: '7. User responsibility',
        paragraphs: [
          'MP3 Downloader relies on license metadata and user confirmations. A CC BY license permits reuse only with attribution and in compliance with its terms. If a video is not CC BY, the user must own it or have the rights holder\u2019s permission. Users are responsible for their downloads and for any subsequent use.'
        ]
      },
      {
        heading: '8. Contact and response time',
        paragraphs: [
          'Use the form below or the contact email displayed on this page. We aim to acknowledge complete notices within 5 business days. Our contact details may change; the current details on this page are authoritative.'
        ]
      }
    ]
  }
};
