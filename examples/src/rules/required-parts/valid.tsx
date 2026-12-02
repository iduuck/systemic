import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from "@/design-system/accordion";

const faqs = [{ id: "cancel", question: "Can I cancel anytime?", answer: "Yes, from the billing page." }];

export function Faq() {
  return (
    <Accordion>
      {faqs.map((faq) => (
        <AccordionItem key={faq.id}>
          <AccordionTrigger>{faq.question}</AccordionTrigger>
          <AccordionPanel>{faq.answer}</AccordionPanel>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

/** Wrappers that pass children through aren't checked. */
export function FaqList({ children }: { children?: unknown }) {
  return <Accordion>{children}</Accordion>;
}
