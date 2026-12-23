Find the work emails of the people in your workspace, and add the right people to your companies. Powered by [PeopleSearch.im](https://peoplesearch.im).

## What it does

- **Find work email.** Tick people in Twenty and press **Find email**. Each person without an email gets the one we find from their name and company, or from their LinkedIn link. The **Email check** field says whether it is verified, likely or not found.
- **Find people at this company.** Open a company, say who you are looking for ("head of sales") and how many. They are added to that company with job title, LinkedIn link and, if you want, work email. Nobody who is already in your workspace is added twice.
- **In your workflows.** Both are workflow steps, so a new person or company can be filled in by itself.
- **In Twenty's AI.** Ask the assistant to find someone's email or the right person at a company.

People who already have an email are left alone, and nothing in your workspace is ever deleted.

## Setup

1. Install the app.
2. Create a free account on [peoplesearch.im](https://peoplesearch.im/login) and make an API key on the [Developers page](https://peoplesearch.im/developers).
3. In Twenty, open **Settings, Apps, Installed, PeopleSearch.im** and paste the key under **Variables**.

## Try it

1. Open **Companies** and open one that has a website.
2. Press **Find people**, at the top right or, when the company opens beside the list, at the bottom of the side panel.
3. Type `head of sales`, choose 3 people and press **Find people**.

The three people appear on the company, with the work emails we find. This takes 3 credits, and 1 more for each email found. A new account starts with 10 credits.

## In a workflow

Start with **Record is created** on People, add the step **Find work emails**, and choose the person from the trigger. For companies, use **Find people at a company** with the role you sell to.

## Pricing

The app is free. Lookups use the credits of your PeopleSearch.im account:

- Work email by name and company: 2 credits
- Work email by LinkedIn link: 3 credits
- A person added to a company: 1 credit, and 1 more for their work email

An email we do not find costs nothing. New accounts get 10 free credits. After that, credits are sold in one-off packs from $5, without a subscription. See the [current prices](https://peoplesearch.im/pricing).

## Privacy

- To find an email, the app sends the person's name and company, or their LinkedIn link. To find people, it sends the role you typed and the company's name and website. Nothing else leaves your workspace, and only when you, a workflow or the assistant runs a lookup.
- Your lookups are kept in your PeopleSearch.im account while it is open. Write to hello@peoplesearch.im to have them deleted.
- Our own software reads the role you type. If it cannot read all of it, the text of that search goes to Claude, an AI model from Anthropic. Nothing about you or your workspace goes with it.
- Your API key is stored by Twenty as a secret.
- The people come from a licensed database of professional profiles. Anyone can [ask to be left out](https://peoplesearch.im/opt-out).

The [privacy policy](https://peoplesearch.im/legal/privacy) has the details. When you contact people, follow the rules on business email and personal data that apply to you, such as the GDPR.

## Good to know

- One run takes up to 100 people for emails, and adds up to 25 people to a company.
- Work emails are found for about one in three people. A company website on the record gives the best result.
- Works with Twenty 2.74 and later, in the cloud and on your own server.

## Support

Write to hello@peoplesearch.im, or [open an issue](https://github.com/founden-bot/twenty-app-peoplesearch/issues). PeopleSearch.im makes this app and is not part of Twenty.
