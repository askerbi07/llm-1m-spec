import { Section } from '../components/ui/Section';
import { Roadmap } from '../components/Roadmap';
import { SECTION_INTROS } from '../data/content';

export function Implementation() {
  return (
    <Section id="sE" code="E" title="План внедрения" intro={SECTION_INTROS.sE}>
      <Roadmap />
    </Section>
  );
}
