import { AccordionItem, AccordionPanel, AccordionTrigger } from "@acme/accordion";

export function FaqItem({ question, answer }: { question: string; answer: string }) {
  return (
    <AccordionItem>
      <AccordionTrigger>{question}</AccordionTrigger>
      <AccordionPanel>{answer}</AccordionPanel>
    </AccordionItem>
  );
}
