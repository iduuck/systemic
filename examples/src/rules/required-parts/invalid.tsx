import { Accordion, AccordionItem, AccordionTrigger } from "@/design-system/accordion";

export function Faq() {
  return (
    // expect-next-line: systomic/required-parts
    <Accordion>
      <AccordionItem>
        <AccordionTrigger>Can I cancel anytime?</AccordionTrigger>
      </AccordionItem>
    </Accordion>
  );
}
