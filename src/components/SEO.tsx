import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

interface SEOProps {
  title: string;
  description: string;
  keywords?: string;
  canonical?: string;
  schema?: Record<string, unknown>;
  ogImage?: string;
  ogType?: 'website' | 'article';
}

export default function SEO({
  title,
  description,
  keywords,
  canonical,
  schema,
  ogImage = '/logo.png',
  ogType = 'website',
}: SEOProps) {
  const { pathname } = useLocation();

  useEffect(() => {
    // 1. Update document title
    const fullTitle = title.includes('Whales Solution') ? title : `${title} | Whales Solution`;
    document.title = fullTitle;

    // Helper to update or create a meta tag
    const updateMetaTag = (attribute: 'name' | 'property', value: string, content: string) => {
      const selector = `meta[${attribute}="${value}"]`;
      let element = document.querySelector(selector);
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, value);
        document.head.appendChild(element);
      }
      element.setAttribute('content', content);
    };

    // 2. Primary Meta Tags
    updateMetaTag('name', 'title', fullTitle);
    updateMetaTag('name', 'description', description);
    if (keywords) {
      updateMetaTag('name', 'keywords', keywords);
    } else {
      updateMetaTag('name', 'keywords', 'Software Development, AI Development, SEO Services, AI Agents, Digital Marketing');
    }

    // 3. Open Graph (Facebook, LinkedIn, WhatsApp)
    updateMetaTag('property', 'og:title', fullTitle);
    updateMetaTag('property', 'og:description', description);
    updateMetaTag('property', 'og:type', ogType);
    updateMetaTag('property', 'og:image', ogImage.startsWith('http') ? ogImage : `https://www.whalessolution.com${ogImage}`);
    updateMetaTag('property', 'og:url', `https://www.whalessolution.com${pathname}`);

    // 4. Twitter Cards
    updateMetaTag('name', 'twitter:card', 'summary_large_image');
    updateMetaTag('name', 'twitter:title', fullTitle);
    updateMetaTag('name', 'twitter:description', description);
    updateMetaTag('name', 'twitter:image', ogImage.startsWith('http') ? ogImage : `https://www.whalessolution.com${ogImage}`);

    // 5. Canonical URL
    const canonicalUrl = canonical || `https://www.whalessolution.com${pathname}`;
    let canonicalElement = document.querySelector('link[rel="canonical"]');
    if (!canonicalElement) {
      canonicalElement = document.createElement('link');
      canonicalElement.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalElement);
    }
    canonicalElement.setAttribute('href', canonicalUrl);

    // 6. JSON-LD Structured Schema Markup
    let schemaScript = document.getElementById('seo-jsonld-schema');
    if (schema) {
      if (!schemaScript) {
        schemaScript = document.createElement('script');
        schemaScript.setAttribute('id', 'seo-jsonld-schema');
        schemaScript.setAttribute('type', 'application/ld+json');
        document.head.appendChild(schemaScript);
      }
      schemaScript.innerHTML = JSON.stringify(schema);
    } else {
      // If no page-specific schema, clean up or inject default Organization Schema
      if (!schemaScript) {
        schemaScript = document.createElement('script');
        schemaScript.setAttribute('id', 'seo-jsonld-schema');
        schemaScript.setAttribute('type', 'application/ld+json');
        document.head.appendChild(schemaScript);
      }
      
      const defaultSchema = {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        'name': 'Whales Solution',
        'url': 'https://www.whalessolution.com',
        'logo': 'https://www.whalessolution.com/logo.png',
        'contactPoint': {
          '@type': 'ContactPoint',
          'telephone': '+447438373644',
          'contactType': 'sales',
          'areaServed': ['US', 'GB', 'PK'],
          'availableLanguage': 'en'
        },
        'sameAs': [
          'https://github.com/Ahmedmalik27/whales'
        ]
      };
      schemaScript.innerHTML = JSON.stringify(defaultSchema);
    }

    // Cleanup logic on component unmount
    return () => {
      // We can optionally keep the script but clean up could be done if needed.
    };
  }, [title, description, keywords, canonical, schema, ogImage, ogType, pathname]);

  return null;
}
