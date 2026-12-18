import {
  AboutSection,
  CategoryGrid,
  ContactSection,
  FeaturedDishesSection,
  HeroSection,
  PartyPackagesSection,
} from '@/features/home';
import { useDocumentTitle } from '@/hooks';

/**
 * Public restaurant homepage assembling the curated section flow.
 */
export function HomePage() {
  useDocumentTitle('Vegetarian Restaurant in Nahan');

  return (
    <>
      <HeroSection />
      <CategoryGrid />
      <FeaturedDishesSection />
      <AboutSection />
      <PartyPackagesSection />
      <ContactSection />
    </>
  );
}
