# CrossLock privacy operations

## Handle a private request

The published privacy contact receives private messages addressed to the project. The maintainer assigns a case reference, records the receipt date, scope, applicable deadline and outcome, and keeps case notes with restricted access. Use minimum necessary identity verification and avoid collecting store credentials or library exports. Keep public issues free of case references that identify a person.

For an applicable UK data protection complaint, acknowledge it within 30 days and investigate appropriately, keep the person informed and communicate the outcome without undue delay. For requests to exercise data protection rights, track the applicable rights deadline separately. Acknowledge and respond using a private medium. Explain which records are held by the project and direct requests concerning store records to the appropriate store. Delete routine closed correspondence within 12 months and document any legal hold. [ICO complaints guidance](https://ico.org.uk/for-organisations/how-to-deal-with-data-protection-complaints/what-do-we-do-when-we-receive-a-complaint/) · [GDPR Article 12](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng#art_12)

## Data flows and screening

| Flow | Data and responsible party | Retention and open verification |
| --- | --- | --- |
| Store checks and GOG import | The installed extension processes listing IDs, titles and the imported library on the user's device. Assess the maintainer's role for each extension flow. CrossLock asks for affirmative consent before optional checking and separately records the ePrivacy and PECR basis for reading or writing device information. | Up to 24 hours within the browser session. Test withdrawal and the preference purpose separately. |
| Steam sync and public catalog lookups | Valve receives the key and account number for the user-initiated sync. Valve and GOG receive the relevant public listing or package identifiers for metadata requests. Confirm their roles and the applicable terms for the specific integration. | The extension never retains the key. If the user opts in, the SteamID64 stays in that browser profile until they forget it, turn off checks or uninstall. Provider retention and any restricted transfers depend on actual roles and requests. |
| Privacy and security correspondence | The maintainer receives private correspondence and handles it for statutory obligations when applicable, or for project support and security. Hostinger provides the mailbox. Vulnerability reporting submitted through GitHub is a separate documented channel. | Follow the privacy policy and document actual provider roles, hosting locations and any applicable safeguards. |

Preliminary DPIA screening for the candidate considers the absence of a developer backend or telemetry, session-only libraries, and an advisory warning with no effect on access, pricing or purchases. The topics to confirm before release are distribution scale, the audience including likely use by children, the risks of game libraries revealing interests, and any combination with provider-side data. If the confirmed processing is likely to be high risk, complete a DPIA before distribution. [ICO DPIA screening guidance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/accountability-and-governance/data-protection-impact-assessments-dpias/when-do-we-need-to-do-a-dpia/)

## Confirm before publishing

- Confirm ongoing monitoring of the private mailbox. Synthetic delivery to the mailbox succeeded during candidate QA. Rehearse a synthetic rights request and a separate complaint. Record the acknowledgement, deadline, decision, final response and deletion date.
- Record territorial scope, per-flow controller roles and lawful bases, including provider roles, hosting locations and any applicable transfer safeguards for private correspondence. Assess terminal access under ePrivacy and PECR separately. Record whether a UK representative is required if the publisher is outside the UK.
- Record the need for a DPIA based on likely risk and assess age-related duties based on the expected audience and distribution. Review the assessment when data use or distribution changes.
- Rehearse the incident workflow using synthetic data. Record the facts, containment, risk assessment, response and notice decisions. Assess supervisory authority notification within the applicable deadline where the breach is reportable, and communication to individuals where the risk is high. [ICO breach guidance](https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/personal-data-breaches-a-guide/)
