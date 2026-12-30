import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "Empresa",
  description: "A Starfil é uma indústria de filtros para o setor automotivo e industrial, instalada desde 1999 em Mendes (RJ).",
};

// Texto enviado pelo Leandro (29/12/2026), com revisão leve de português e divisão em blocos.
const SECTIONS: { title: string; paragraphs: string[] }[] = [
  {
    title: "Qualidade",
    paragraphs: [
      "Utilizando matérias-primas de primeira qualidade e mão de obra qualificada, obtemos um produto de alta qualidade. O armazenamento é feito em locais livres de umidade e poeira, seguindo as especificações técnicas exigidas pelas montadoras.",
      "Por meio de avaliações periódicas, revisamos todos os procedimentos com o intuito de aprimorar nossos produtos, que são testados rigorosamente em condições adversas para melhorar a qualidade e proporcionar um produto de confiança, que satisfaça o consumidor final.",
    ],
  },
  {
    title: "Equipe",
    paragraphs: ["Nossa mão de obra é constantemente aprimorada por meio de cursos profissionalizantes e palestras."],
  },
  {
    title: "Logística",
    paragraphs: ["Nossas entregas são caracterizadas pela agilidade, pontualidade, segurança e rapidez."],
  },
  {
    title: "Ética e transparência",
    paragraphs: [
      "Possuímos uma política de transparência nas obrigações e deveres nas áreas governamental e ambiental e com nossos colaboradores, sendo a ética um parâmetro constante em nossas relações.",
    ],
  },
  {
    title: "Atendimento",
    paragraphs: [
      "Nossos representantes possuem vasta experiência no mercado de elementos filtrantes e transmitem sempre as informações necessárias para suprir as necessidades dos nossos clientes.",
      "Estamos sempre buscando melhorias em nossos procedimentos e relacionamentos, para nos tornarmos cada vez mais ágeis nos contatos com nossos parceiros: consumidores, clientes, fornecedores e funcionários.",
    ],
  },
];

export default function EmpresaPage() {
  return (
    <>
      <PageHeader title="Empresa" trail={[{ label: "Empresa" }]} />
      <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10 sm:px-6">
        <header className="flex flex-col gap-4">
          <p className="text-lg leading-relaxed">
            A <strong className="font-bold text-black">STARFIL</strong> é uma indústria de filtros para o setor automotivo e industrial, instalada desde 1999 em Mendes, no estado do Rio de Janeiro, a 100 km da
            capital.
          </p>
        </header>
        {SECTIONS.map((s) => (
          <section key={s.title} className="flex flex-col gap-3 border-t border-line pt-6">
            <h2 className="font-display text-xl font-bold text-brand">{s.title}</h2>
            {s.paragraphs.map((p) => (
              <p key={p.slice(0, 20)} className="leading-relaxed">
                {p}
              </p>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
