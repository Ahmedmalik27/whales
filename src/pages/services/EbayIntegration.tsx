import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Boxes, RefreshCcw, ListChecks, PlugZap, ShieldCheck, LineChart, ArrowRight } from 'lucide-react';
import SEO from '../../components/SEO';

const FAQS = [
  {
    q: 'What can the eBay API actually automate?',
    a: 'Listing creation and revision, inventory and price sync, order retrieval, dispatch and tracking upload, returns, and messaging. If you currently do it by hand in Seller Hub, it can almost certainly be done through the API instead.',
  },
  {
    q: 'Can you keep eBay, Amazon and my own store in sync?',
    a: 'Yes. We set one system as the source of truth for stock and price, then push changes out to every channel. That is what stops the overselling and the refunds that follow it.',
  },
  {
    q: 'Do I need to move off my current platform?',
    a: 'Usually not. We integrate with WooCommerce, Shopify and custom storefronts over their existing APIs rather than asking you to migrate.',
  },
  {
    q: 'How long does an integration take?',
    a: 'A single focused sync, such as stock levels or order import, is typically days rather than weeks. A full multichannel setup depends on how many channels and how clean your product data is.',
  },
  {
    q: 'Who owns the code and the API credentials?',
    a: 'You do. The repository, the eBay developer account and every key stay in your name. We work inside your accounts, not ours.',
  },
];

const EbayIntegration = () => {
  return (
    <div className="pt-24 pb-20 px-6 md:px-[8%] min-h-screen bg-bg-base">
      <SEO
        title="eBay API Integration & Marketplace Automation"
        description="Custom eBay API integration: listing automation, real-time inventory sync across eBay, Amazon and your own store, and automated order and dispatch handling."
        keywords="eBay API integration, eBay listing automation, multichannel inventory sync, eBay Amazon integration, marketplace automation, eBay developer, ecommerce integration UK"
        schema={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Service',
              'name': 'eBay API Integration Services',
              'serviceType': 'Marketplace and eCommerce API Integration',
              'description':
                'Custom eBay API integration covering listing automation, inventory and price synchronisation across marketplaces, and automated order, dispatch and returns handling.',
              'provider': {
                '@type': 'Organization',
                'name': 'Whales Solution',
                'url': 'https://www.whalessolution.com/',
              },
              'areaServed': [
                { '@type': 'Country', 'name': 'United Kingdom' },
                { '@type': 'Country', 'name': 'United States' },
              ],
            },
            {
              '@type': 'FAQPage',
              'mainEntity': FAQS.map((item) => ({
                '@type': 'Question',
                'name': item.q,
                'acceptedAnswer': { '@type': 'Answer', 'text': item.a },
              })),
            },
          ],
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-4xl mx-auto"
      >
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-neon-blue/10 border border-neon-blue/20 rounded-full mb-6">
          <PlugZap className="w-4 h-4 text-neon-blue" />
          <span className="text-[10px] font-bold text-neon-blue uppercase tracking-widest">
            eBay &amp; Marketplace Integration
          </span>
        </div>

        <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold font-space-grotesk leading-tight mb-8">
          eBay API Integration that <span className="text-neon-blue">ends the copy-paste</span>
        </h1>

        <p className="text-xl text-text-muted leading-relaxed mb-6">
          If your team is retyping orders, updating stock in three places and reconciling spreadsheets
          at the end of the week, the problem is not effort. It is that your systems are not talking
          to each other.
        </p>

        <p className="text-lg text-text-muted leading-relaxed mb-12">
          We build direct eBay API integrations, and connect them to Amazon, Google Merchant Center,
          WooCommerce, Shopify and your internal systems, so stock, prices and orders move on their
          own.
        </p>

        <h2 className="text-2xl md:text-3xl font-bold font-space-grotesk mb-8">What we build</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-20">
          <div className="p-8 bg-white/5 border border-white/10 rounded-2xl hover:border-neon-blue/50 transition-all group">
            <ListChecks className="w-10 h-10 text-neon-blue mb-6 group-hover:scale-110 transition-transform" />
            <h3 className="text-xl font-bold mb-4">Listing automation</h3>
            <p className="text-text-muted text-sm leading-relaxed">
              Create and revise listings in bulk from your own product data, with consistent titles,
              item specifics and categories, instead of editing them one at a time in Seller Hub.
            </p>
          </div>

          <div className="p-8 bg-white/5 border border-white/10 rounded-2xl hover:border-neon-blue/50 transition-all group">
            <RefreshCcw className="w-10 h-10 text-neon-blue mb-6 group-hover:scale-110 transition-transform" />
            <h3 className="text-xl font-bold mb-4">Real-time inventory sync</h3>
            <p className="text-text-muted text-sm leading-relaxed">
              One source of truth for stock and price, pushed to every channel. This is the fix for
              overselling, cancelled orders and the defect rate that follows them.
            </p>
          </div>

          <div className="p-8 bg-white/5 border border-white/10 rounded-2xl hover:border-neon-blue/50 transition-all group">
            <Boxes className="w-10 h-10 text-neon-blue mb-6 group-hover:scale-110 transition-transform" />
            <h3 className="text-xl font-bold mb-4">Order &amp; dispatch flow</h3>
            <p className="text-text-muted text-sm leading-relaxed">
              Orders pulled automatically into your system, routed to your supplier or warehouse, with
              tracking numbers uploaded back to eBay without anyone opening a spreadsheet.
            </p>
          </div>

          <div className="p-8 bg-white/5 border border-white/10 rounded-2xl hover:border-neon-blue/50 transition-all group">
            <LineChart className="w-10 h-10 text-neon-blue mb-6 group-hover:scale-110 transition-transform" />
            <h3 className="text-xl font-bold mb-4">Margin visibility</h3>
            <p className="text-text-muted text-sm leading-relaxed">
              Fees, shipping and supplier cost pulled into one view, so you can see which channel and
              which SKU actually makes money rather than guessing at the end of the month.
            </p>
          </div>
        </div>

        <h2 className="text-2xl md:text-3xl font-bold font-space-grotesk mb-6">
          Why multichannel sellers call us
        </h2>

        <ul className="space-y-4 mb-20 text-text-muted">
          <li className="flex gap-3">
            <ArrowRight className="w-5 h-5 text-neon-blue shrink-0 mt-1" />
            <span>Stock counts disagree between channels, so you oversell and refund.</span>
          </li>
          <li className="flex gap-3">
            <ArrowRight className="w-5 h-5 text-neon-blue shrink-0 mt-1" />
            <span>The same product is described four different ways, so none of them rank.</span>
          </li>
          <li className="flex gap-3">
            <ArrowRight className="w-5 h-5 text-neon-blue shrink-0 mt-1" />
            <span>Orders arrive in several inboxes and leave in one fragile spreadsheet.</span>
          </li>
          <li className="flex gap-3">
            <ArrowRight className="w-5 h-5 text-neon-blue shrink-0 mt-1" />
            <span>Nobody is certain which channel is profitable once fees are counted.</span>
          </li>
          <li className="flex gap-3">
            <ArrowRight className="w-5 h-5 text-neon-blue shrink-0 mt-1" />
            <span>A price change takes an afternoon because it has to be made everywhere by hand.</span>
          </li>
        </ul>

        <div className="p-8 bg-white/5 border border-white/10 rounded-2xl mb-20">
          <ShieldCheck className="w-10 h-10 text-neon-blue mb-6" />
          <h2 className="text-2xl font-bold mb-4">We have run these systems ourselves</h2>
          <p className="text-text-muted leading-relaxed mb-4">
            This is not a service we added because marketplaces are busy. Our team runs day-to-day
            e-commerce operations across eBay, Amazon, Temu, Facebook Marketplace, Google Merchant
            Center and CJ Dropshipping, and built the eBay API integration behind a live multi-store
            operation.
          </p>
          <p className="text-text-muted leading-relaxed">
            That means we know where the integration actually hurts: rate limits, item specifics,
            variation listings, returns, and the reconciliation nobody budgets for.
          </p>
          <Link
            to="/case-studies"
            className="inline-flex items-center gap-2 mt-6 text-neon-blue font-bold hover:gap-3 transition-all"
          >
            Read the case studies <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <h2 className="text-2xl md:text-3xl font-bold font-space-grotesk mb-8">
          Frequently asked questions
        </h2>

        <div className="space-y-6 mb-20">
          {FAQS.map((item) => (
            <div key={item.q} className="p-6 bg-white/5 border border-white/10 rounded-2xl">
              <h3 className="text-lg font-bold mb-3">{item.q}</h3>
              <p className="text-text-muted text-sm leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>

        <div className="relative p-10 bg-neon-blue rounded-3xl overflow-hidden">
          <div className="relative z-10">
            <h2 className="text-3xl font-bold text-bg-base mb-4">
              Tell us what you update by hand
            </h2>
            <p className="text-bg-base/80 mb-8 max-w-xl">
              Send us the list of things your team retypes each week. We will tell you honestly which
              of them the eBay API can take over, and which are not worth automating yet.
            </p>
            <Link
              to="/#contact"
              className="inline-block px-8 py-4 bg-bg-base text-white rounded-xl font-bold hover:scale-105 transition-all shadow-xl"
            >
              Get an integration review
            </Link>
          </div>
          <PlugZap className="absolute -bottom-10 -right-10 w-64 h-64 text-bg-base/10 rotate-12" />
        </div>
      </motion.div>
    </div>
  );
};

export default EbayIntegration;
