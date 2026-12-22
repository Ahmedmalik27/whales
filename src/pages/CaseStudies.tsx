import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Store, PackageSearch, PawPrint, Globe, ArrowRight, ExternalLink } from 'lucide-react';
import SEO from '../components/SEO';

interface CaseStudy {
  id: string;
  name: string;
  url: string;
  sector: string;
  icon: typeof Store;
  summary: string;
  challenge: string[];
  built: string[];
  stack: string[];
}

const CASE_STUDIES: CaseStudy[] = [
  {
    id: 'ichiban-group',
    name: 'Ichiban Group',
    url: 'https://ichibangroup.co.uk',
    sector: 'Diversified group / Multichannel eCommerce',
    icon: Store,
    summary:
      'A diversified group trading since 1981 across finance, real estate, hospitality, eCommerce, education and media. We build and run the web platform behind every division, and handle their SEO, paid ads and social alongside it.',
    challenge: [
      'Seven distinct businesses, each needing its own site, its own audience and its own marketing, while still reading as one group.',
      'A corporate hub that has to route very different visitors, from landlords and borrowers to property buyers, students and shoppers, to the right division.',
      'Products listed across several marketplaces, each with its own rules for titles, item specifics and categories.',
      'Stock held in one place but sold in many, which is where overselling and cancelled orders begin.',
      'Product feeds for Google Merchant Center that fail quietly and take listings offline.',
    ],
    built: [
      'The group corporate site at ichibangroup.co.uk, presenting every division and routing enquiries to the right one.',
      'Separate web platforms for each division: Capital, Stays, Estates and Academy, built and maintained by our team.',
      'A direct eBay API integration for listing creation, revision and order retrieval, replacing manual work in Seller Hub.',
      'Synchronisation so stock and price changes propagate to every channel from a single source of truth.',
      'Order and dispatch flow connecting marketplace orders through to fulfilment and tracking upload.',
      'Google Merchant Center feed management, plus CJ Dropshipping supply integration.',
      'Ongoing SEO, paid advertising and social media management across the group.',
    ],
    stack: ['eBay API', 'Amazon', 'Google Merchant Center', 'CJ Dropshipping', 'WordPress', 'SEO', 'Paid ads', 'Social'],
  },
  {
    id: 'furniture-uk-direct',
    name: 'Furniture UK Direct',
    url: 'https://furnitureukdirect.com',
    sector: 'Furniture retail / WooCommerce',
    icon: PackageSearch,
    summary:
      'A UK furniture store running a catalogue of more than 800 products on WooCommerce, selling the same range through eBay and Amazon, supplied on a 7 to 10 day delivery model, and expanding into social commerce.',
    challenge: [
      'A catalogue large enough that manual product and content management does not scale.',
      'Delivery expectations set by the supplier, which have to be communicated clearly or they become support tickets and disputes.',
      'Competing in a furniture market where the established names hold the obvious search terms.',
      'The same catalogue listed on eBay and Amazon as well as the store, so stock and prices have to agree across all three.',
      'Extending the same catalogue into new sales channels without duplicating the work.',
    ],
    built: [
      'The storefront itself, built on WordPress and WooCommerce around a catalogue of 800+ products.',
      'Product and category structure designed so the catalogue stays navigable as it grows.',
      'An ongoing SEO programme targeting the specific, buyable search terms rather than the head terms held by national retailers.',
      'eBay and Amazon marketplace listings, kept in step with the WooCommerce catalogue.',
      'TikTok Shop setup, taking the existing catalogue into social commerce.',
    ],
    stack: ['WordPress', 'WooCommerce', 'eBay', 'Amazon', 'Technical SEO', 'TikTok Shop'],
  },
  {
    id: 'petsupplier',
    name: 'PetSupplier',
    url: 'https://petsupplier.co.uk',
    sector: 'Pet supplies / dropshipping',
    icon: PawPrint,
    summary:
      'A UK pet supplies store built on a dropshipping model and sold through eBay and Amazon as well as its own site, where margins are thin and the business depends on being found by the right buyers.',
    challenge: [
      'A dropshipping model, so profitability depends on cheap, well-qualified traffic rather than on markup.',
      'A crowded UK pet market dominated by large retailers with established domain authority.',
      'The same products sold on eBay and Amazon alongside the store, which only works if stock and pricing stay aligned.',
      'Building enough trust for a first purchase from an unfamiliar brand.',
    ],
    built: [
      'The storefront, product structure and supplier flow behind it.',
      'An SEO programme aimed at long-tail product and problem searches where a smaller store can realistically rank.',
      'eBay and Amazon listings running alongside the store, from the same product data.',
      'Social presence built alongside the site, so the brand has somewhere to prove it is real.',
    ],
    stack: ['eCommerce build', 'eBay', 'Amazon', 'Technical SEO', 'Social media'],
  },
  {
    id: 'pkbazaar',
    name: 'PK Bazaar',
    url: 'https://pkbazaar.pk',
    sector: 'Cross-border eCommerce / Pakistan',
    icon: Globe,
    summary:
      'An import storefront bringing international supplements, beauty and personal care brands into Pakistan, with cash on delivery, WhatsApp ordering and a sourcing service for anything not already listed.',
    challenge: [
      'A cross-border import model, so pricing has to absorb shipping, duties and currency movement and still look fair next to local alternatives.',
      'eBay and Amazon do not operate as sales channels in Pakistan, so there is no marketplace traffic to fall back on. Every order has to be earned through search, social or WhatsApp.',
      'Cash on delivery is the norm in the market, which puts the risk of every unfulfilled order on the store.',
      'Shoppers search for the international brand names they already know, not for categories.',
    ],
    built: [
      'The storefront and catalogue across supplements, beauty, personal care, baby and oral care.',
      'A custom sourcing flow: a customer sends a product link and the team quotes and imports it, turning requests for unlisted products into orders.',
      'Cash on delivery and WhatsApp ordering, matching how people in the market actually buy.',
      'Product pages and SEO built around the branded, price-in-Pakistan searches that drive this category.',
    ],
    stack: ['WordPress', 'WooCommerce', 'Technical SEO', 'WhatsApp commerce', 'Cash on delivery'],
  },
];

const MORE_WORK = [
  {
    name: 'Ichiban Stays',
    url: 'https://ichibanstays.com',
    sector: 'Short let management',
    line: 'Short let management for UK landlords: property preparation, listing on Airbnb and Booking.com, guest support and monthly owner statements.',
  },
  {
    name: 'Ichiban Capital',
    url: 'https://ichibancapital.com',
    sector: 'Property and commercial finance',
    line: 'A specialist finance site covering buy-to-let, bridging and commercial lending, built around enquiry capture and a large lender network.',
  },
  {
    name: 'Ichiban Estates',
    url: 'https://ichibanestates.com',
    sector: 'Property sales',
    line: 'Property sales and new-development listings for London and international buyers, with structured property data and enquiry routing.',
  },
  {
    name: 'Ichiban Academy',
    url: 'https://ichibanacademy.com',
    sector: 'Training platform',
    line: 'A property finance training platform, built around course enrolment and lead capture.',
  },
];

const CaseStudies = () => {
  return (
    <div className="pt-24 pb-20 px-6 md:px-[8%] min-h-screen bg-bg-base">
      <SEO
        title="eCommerce & Marketplace Case Studies"
        description="Case studies from Whales Solution: the Ichiban Group platform and eBay API integration, an 800-product WooCommerce store for Furniture UK Direct, and eCommerce SEO for PetSupplier."
        keywords="ecommerce case studies, eBay API integration case study, WooCommerce development UK, multichannel retail, dropshipping SEO, Whales Solution portfolio"
        schema={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          'name': 'Whales Solution Case Studies',
          'description':
            'Detailed case studies covering multichannel marketplace integration, WooCommerce storefronts and eCommerce SEO delivered by Whales Solution.',
          'publisher': {
            '@type': 'Organization',
            'name': 'Whales Solution',
            'url': 'https://www.whalessolution.com/',
          },
          'mainEntity': {
            '@type': 'ItemList',
            'itemListElement': CASE_STUDIES.map((study, index) => ({
              '@type': 'ListItem',
              'position': index + 1,
              'name': study.name,
              'url': `https://www.whalessolution.com/case-studies#${study.id}`,
            })),
          },
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-4xl mx-auto"
      >
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-neon-blue/10 border border-neon-blue/20 rounded-full mb-6">
          <span className="text-[10px] font-bold text-neon-blue uppercase tracking-widest">
            Case Studies
          </span>
        </div>

        <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold font-space-grotesk leading-tight mb-8">
          Work we have <span className="text-neon-blue">built and run</span>
        </h1>

        <p className="text-xl text-text-muted leading-relaxed mb-16">
          These are not mockups. Each of these is a live store with real orders, real suppliers and
          real customers, and our team has been inside the operations of every one of them.
        </p>

        <div className="space-y-16">
          {CASE_STUDIES.map((study) => {
            const Icon = study.icon;
            return (
              <article
                key={study.id}
                id={study.id}
                className="p-8 md:p-10 bg-white/5 border border-white/10 rounded-3xl scroll-mt-28"
              >
                <div className="flex items-start gap-4 mb-6">
                  <Icon className="w-10 h-10 text-neon-blue shrink-0" />
                  <div>
                    <h2 className="text-2xl md:text-3xl font-bold font-space-grotesk">
                      {study.name}
                    </h2>
                    <p className="text-[11px] font-bold text-neon-blue uppercase tracking-widest mt-1">
                      {study.sector}
                    </p>
                  </div>
                </div>

                <p className="text-lg text-text-muted leading-relaxed mb-8">{study.summary}</p>

                <h3 className="text-sm font-bold uppercase tracking-widest text-white/70 mb-4">
                  The challenge
                </h3>
                <ul className="space-y-3 mb-8">
                  {study.challenge.map((line) => (
                    <li key={line} className="flex gap-3 text-text-muted text-sm leading-relaxed">
                      <span className="text-neon-blue shrink-0">&bull;</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>

                <h3 className="text-sm font-bold uppercase tracking-widest text-white/70 mb-4">
                  What we built
                </h3>
                <ul className="space-y-3 mb-8">
                  {study.built.map((line) => (
                    <li key={line} className="flex gap-3 text-text-muted text-sm leading-relaxed">
                      <ArrowRight className="w-4 h-4 text-neon-blue shrink-0 mt-1" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap gap-2 mb-8">
                  {study.stack.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider bg-neon-blue/10 border border-neon-blue/20 text-neon-blue rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <a
                  href={study.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-neon-blue font-bold hover:gap-3 transition-all"
                >
                  Visit the live site <ExternalLink className="w-4 h-4" />
                </a>
              </article>
            );
          })}
        </div>

        <h2 className="text-2xl md:text-3xl font-bold font-space-grotesk mt-20 mb-4">
          More sites we have built
        </h2>
        <p className="text-text-muted leading-relaxed mb-8">
          Each Ichiban Group division has its own site and its own audience. We built all of them,
          and we handle their SEO, paid advertising and social media as well.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {MORE_WORK.map((item) => (
            <a
              key={item.url}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block p-6 bg-white/5 border border-white/10 rounded-2xl hover:border-neon-blue/50 transition-all group"
            >
              <div className="flex items-center justify-between gap-3 mb-2">
                <h3 className="text-lg font-bold">{item.name}</h3>
                <ExternalLink className="w-4 h-4 text-neon-blue shrink-0" />
              </div>
              <p className="text-[11px] font-bold text-neon-blue uppercase tracking-widest mb-3">
                {item.sector}
              </p>
              <p className="text-text-muted text-sm leading-relaxed">{item.line}</p>
            </a>
          ))}
        </div>

        <div className="relative p-10 bg-neon-blue rounded-3xl overflow-hidden mt-20">
          <div className="relative z-10">
            <h2 className="text-3xl font-bold text-bg-base mb-4">
              Running something similar?
            </h2>
            <p className="text-bg-base/80 mb-8 max-w-xl">
              If you sell across more than one channel, the problems above will look familiar. Tell us
              where yours are and we will tell you what is worth fixing first.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                to="/#contact"
                className="inline-block px-8 py-4 bg-bg-base text-white rounded-xl font-bold hover:scale-105 transition-all shadow-xl"
              >
                Start a conversation
              </Link>
              <Link
                to="/ebay-api-integration"
                className="inline-block px-8 py-4 bg-bg-base/10 text-bg-base border border-bg-base/30 rounded-xl font-bold hover:bg-bg-base/20 transition-all"
              >
                eBay API integration
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default CaseStudies;
