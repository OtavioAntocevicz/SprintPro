import { Link } from 'react-router-dom'
import { AppHeader } from '../components/AppHeader'
import { AuthHomeRedirect } from '../components/AuthHomeRedirect'
import { PublicShell } from '../components/PublicShell'

const features = [
  {
    title: 'Boards Kanban intuitivos',
    description: 'Arraste e solte tarefas entre colunas com interface fluida e responsiva.',
  },
  {
    title: 'Sincronização automática',
    description: 'Atualização periódica do quadro para manter o time alinhado sem recarregar a página.',
  },
  {
    title: 'Gestão de prazos',
    description: 'Defina datas limite e prioridades para manter o foco no que importa.',
  },
  {
    title: 'Permissões por função',
    description: 'Gestor e colaboradores com regras claras de acesso e favoritos controlados.',
  },
  {
    title: 'Convites por link',
    description: 'Convide colaboradores com link seguro — envio por e-mail em breve.',
  },
  {
    title: 'Modo escuro',
    description: 'Interface confortável em ambientes claros ou escuros.',
  },
]

const stats = [
  { value: 'Kanban', label: '3 colunas operacionais' },
  { value: 'Multi', label: 'Quadros por organização' },
  { value: 'PWA', label: 'Instalável no navegador' },
  { value: 'Neon', label: 'PostgreSQL em produção' },
]

const steps = [
  {
    number: '1',
    title: 'Crie sua organização',
    description: 'Cadastre-se e configure seu workspace em segundos.',
  },
  {
    number: '2',
    title: 'Convide seu time',
    description: 'Gere convites e compartilhe o link com cada colaborador.',
  },
  {
    number: '3',
    title: 'Comece a colaborar',
    description: 'Crie boards, organize tarefas e acompanhe o progresso.',
  },
]

const testimonials = [
  {
    quote: 'Kanban simples e direto — nosso time usa todos os dias sem fricção.',
    name: 'Equipe de operações',
    role: 'MVP SprintPro',
  },
  {
    quote: 'Filtros, favoritos e histórico de concluídas resolvem o dia a dia.',
    name: 'Gestores de projeto',
    role: 'MVP SprintPro',
  },
  {
    quote: 'Deploy na Vercel com API e frontend no mesmo repositório.',
    name: 'Time técnico',
    role: 'MVP SprintPro',
  },
]

const plans = [
  {
    name: 'MVP',
    price: 'Grátis',
    period: '',
    highlight: true,
    items: ['Organização ilimitada no seu workspace', 'Múltiplos quadros Kanban', 'Tarefas, notas e categorias', 'Relatórios e dashboard'],
  },
]

const faqs = [
  {
    question: 'Preciso de cartão de crédito?',
    answer: 'Não. O SprintPro está em fase MVP e pode ser usado gratuitamente.',
  },
  {
    question: 'Como funcionam os convites?',
    answer: 'O gestor gera um convite e compartilha o link manualmente. O envio automático por e-mail será adicionado em breve.',
  },
  {
    question: 'Posso usar em produção?',
    answer: 'Sim. O projeto inclui deploy na Vercel, banco Neon e autenticação JWT.',
  },
  {
    question: 'Há colaboração em tempo real?',
    answer: 'O quadro atualiza automaticamente por polling. WebSockets podem ser adicionados futuramente.',
  },
]

export function LandingPage() {
  return (
    <PublicShell className="bg-[#f3f4f7]">
      <AuthHomeRedirect />
      <AppHeader />
      <section className="border-b border-line/60 px-4 py-18 text-center">
        <div className="mx-auto max-w-4xl">
          <h1 className="text-5xl font-extrabold tracking-tight text-ink md:text-6xl">
            Gestão de tarefas que
            <br />
            acelera seu time
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-ink-muted">
            Organize projetos com Kanban, filtros, relatórios e permissões — MVP pronto para operar seu time.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/login?mode=signup"
              className="rounded-control bg-primary px-6 py-2.5 font-semibold !text-on-primary hover:bg-primary-hover"
            >
              Criar conta
            </Link>
            <Link
              to="/login?mode=login"
              className="rounded-control border border-line-strong bg-surface px-6 py-2.5 font-semibold text-ink hover:bg-canvas"
            >
              Entrar
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-sunken/70 px-4 py-10">
        <div className="mx-auto grid w-full max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <article key={stat.label} className="text-center">
              <p className="text-4xl font-bold text-ink">{stat.value}</p>
              <p className="mt-2 text-sm text-ink-muted">{stat.label}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="recursos" className="mx-auto w-full max-w-6xl px-4 py-12">
        <div className="text-center">
          <h2 className="text-4xl font-bold text-ink">Recursos que fazem a diferença</h2>
          <p className="mt-2 text-ink-muted">
            Tudo que você precisa para gerenciar projetos com eficiência
          </p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <article
              key={feature.title}
              className="rounded-card border border-line bg-surface p-5"
            >
              <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-control bg-sunken p-1">
                <img src="/logo.svg" alt="" aria-hidden="true" className="h-full w-full rounded-md" />
              </div>
              <h3 className="font-semibold text-ink">{feature.title}</h3>
              <p className="mt-2 text-sm text-ink-muted">{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="como-funciona" className="bg-sunken/70 px-4 py-12">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <h2 className="text-4xl font-bold text-ink">Como funciona</h2>
            <p className="mt-2 text-ink-muted">Comece em 3 passos simples</p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map((step) => (
              <article key={step.number} className="text-center">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary font-semibold text-on-primary">
                  {step.number}
                </span>
                <h3 className="mt-4 text-xl font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm text-ink-muted">{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-12">
        <div className="text-center">
          <h2 className="text-4xl font-bold text-ink">O que nossos clientes dizem</h2>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {testimonials.map((item) => (
            <article key={item.name} className="rounded-card border border-line bg-surface p-5">
              <p className="text-sm text-ink-muted">"{item.quote}"</p>
              <p className="mt-4 font-semibold text-ink">{item.name}</p>
              <p className="text-xs text-ink-subtle">{item.role}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="planos" className="bg-sunken/70 px-4 py-12">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <h2 className="text-4xl font-bold text-ink">Planos para todos os tamanhos</h2>
            <p className="mt-2 text-ink-muted">Escolha o plano ideal para seu time</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {plans.map((plan) => (
              <article
                key={plan.name}
                className={`rounded-panel border p-5 ${
                  plan.highlight
                    ? 'border-ink bg-primary text-on-primary shadow-lg'
                    : 'border-line bg-surface'
                }`}
              >
                <h3 className={`text-2xl font-bold ${plan.highlight ? 'text-white' : 'text-ink'}`}>
                  {plan.name}
                </h3>
                <p className={`mt-2 text-4xl font-extrabold ${plan.highlight ? 'text-white' : 'text-ink'}`}>
                  {plan.price}
                  <span className={`text-base font-medium ${plan.highlight ? 'text-on-primary' : 'text-ink-subtle'}`}>
                    {plan.period}
                  </span>
                </p>
                <ul className="mt-4 space-y-2">
                  {plan.items.map((item) => (
                    <li key={item} className={`text-sm ${plan.highlight ? 'text-on-primary' : 'text-ink-muted'}`}>
                      ✓ {item}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/login?mode=signup"
                  className={`mt-6 block rounded-control px-4 py-2 text-center font-semibold ${
                    plan.highlight
                      ? 'bg-surface text-ink'
                      : 'bg-sunken text-ink'
                  }`}
                >
                  Começar
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="mx-auto w-full max-w-6xl px-4 py-12">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-center text-4xl font-bold text-ink">Perguntas frequentes</h2>
          <div className="mt-6 space-y-4">
            {faqs.map((faq) => (
              <article key={faq.question} className="rounded-card border border-line bg-surface p-4">
                <h3 className="font-semibold text-ink">{faq.question}</h3>
                <p className="mt-1 text-sm text-ink-muted">{faq.answer}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-surface px-4 py-8">
        <div className="mx-auto grid w-full max-w-6xl justify-items-center gap-8 text-center text-sm md:grid-cols-2">
          <div className="text-center">
            <div className="mx-auto mb-3 flex w-fit items-center gap-2">
              <img src="/logo.svg" alt="" aria-hidden="true" className="h-9 w-9 rounded-[22%] shadow-sm" />
              <p className="font-bold text-ink">SprintPro</p>
            </div>
            <p className="mt-2 text-ink-muted">Gestão de tarefas moderna para times de alta performance.</p>
          </div>
          <div className="text-center">
            <p className="font-semibold text-ink">Contato</p>
            <a
              href="https://www.linkedin.com/in/otavio-antocevicz/"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-ink-muted hover:text-ink"
            >
              LinkedIn
            </a>
          </div>
        </div>
        <p className="mx-auto mt-8 max-w-6xl border-t border-line pt-4 text-center text-xs text-ink-subtle">
          © 2026 SprintPro. Todos os direitos reservados.
        </p>
      </footer>
    </PublicShell>
  )
}
