import type { Song, Setlist } from '../types/cifra';

export const SAMPLE_SONGS: Song[] = [
  {
    id: 'song-1',
    title: 'Tempo Perdido',
    artist: 'Legião Urbana',
    originalKey: 'C',
    transposeSteps: 0,
    capo: 0,
    bpm: 112,
    timeSignature: '4/4',
    tags: ['Rock Nacional', 'Violão', 'Clássico'],
    notes: 'Batida rock constante. Atenção na transição rápida entre Bm e Am no verso.',
    isFavorite: true,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    melody: `[C] E4:4 G4:4 B4:4 C5:4 | [Am] A4:4 G4:4 E4:2 | [Bm] D4:4 F#4:4 A4:4 B4:4 | [Em] G4:2 E4:2 | [C] E4:4 G4:4 A4:4 G4:4 | [Am] C5:2 B4:2 | [Bm] A4:4 G4:4 F#4:4 D4:4 | [Em] E4:1`,
    content: `[Intro]
C   Am   Bm   Em
C   Am   Bm   Em

[Verso 1]
C           Am
Todos os dias quando acordo
Bm                Em
Não tenho mais o tempo que passou
C               Am
Mas tenho muito tempo
Bm                 Em
Temos todo o tempo do mundo

[Verso 2]
C            Am
Todos os dias antes de dormir
Bm                    Em
Lembro e esqueço como foi o dia
C               Am
Sempre em frente
Bm               Em
Não temos tempo a perder

[Ponte]
C                Am
Nosso suor sagrado
Bm                      Em
É bem mais belo que esse sangue amargo
C           Am      Bm     Em
E tão sério... e selvagem
C           Am      Bm     Em
E tão sério... e selvagem

[Refrão]
C              Am
Veja o sol dessa manhã tão cinza
Bm                      Em
A tempestade que chega é da cor dos teus olhos
C       Am    Bm    Em
Castanhos...`,
  },
  {
    id: 'song-2',
    title: 'Anunciação',
    artist: 'Alceu Valença',
    originalKey: 'G',
    transposeSteps: 0,
    capo: 0,
    bpm: 96,
    timeSignature: '4/4',
    tags: ['MPB', 'Roda de Violão', 'Nordeste'],
    notes: 'Ritmo animado de xote/baião estilizado. Ótima para abrir roda de violão!',
    isFavorite: true,
    createdAt: '2026-12-02T10:00:00Z',
    updatedAt: '2026-12-02T10:00:00Z',
    melody: `[G] B4:4 D5:4 D5:4 B4:4 | [Am] C5:4 B4:4 A4:2 | [C] E4:4 G4:4 C5:4 A4:4 | [G] B4:2 G4:2 | [G] G4:4 B4:4 D5:2 | [Am] C5:4 A4:2 R:4 | [C] E4:4 G4:4 A4:4 F#4:4 | [G] G4:1`,
    content: `[Intro]
G   Am   C   G

[Verso 1]
G                                Am
Na bruma leve das paixões que vêm de dentro
          C                       G
Tu vens chegando pra brincar no meu quintal
                               Am
No teu cavalo, peito nu, cabelo ao vento
           C                         G
E o sol quarando nossas roupas no varal

[Refrão]
G                 Am
Tu vens, tu vens
        C                G
Eu já escuto os teus sinais
G                 Am
Tu vens, tu vens
        C                G
Eu já escuto os teus sinais

[Verso 2]
G                                 Am
A voz do anjo sussurrou no meu ouvido
         C                      G
Eu não duvido já escuto os teus sinais
                                 Am
Que tu virias numa manhã de domingo
          C                       G
Eu te anuncio nos sinos das catedrais`,
  },
  {
    id: 'song-3',
    title: 'Evidências',
    artist: 'Chitãozinho & Xororó',
    originalKey: 'E',
    transposeSteps: 0,
    capo: 0,
    bpm: 74,
    timeSignature: '4/4',
    tags: ['Sertanejo', 'Clássico', 'Karaokê'],
    notes: 'Entrar suave no dedilhado e crescer na virada antes do refrão.',
    isFavorite: true,
    createdAt: '2026-12-03T10:00:00Z',
    updatedAt: '2026-12-03T10:00:00Z',
    melody: `[E] G#4:4 B4:4 E5:4 D#5:4 | [C#m] C#5:2 G#4:2 | [A] A4:4 B4:4 C#5:4 A4:4 | [B7] B4:2 F#4:2 | [E] G#4:4 B4:4 E5:2 | [G#m] D#5:4 B4:4 G#4:2 | [C#m] C#5:4 A4:4 [B7] F#4:4 D#4:4 | [E] E4:1`,
    content: `[Intro]
E   E7M   A   B7

[Verso 1]
E                      B/D#
Quando eu digo que deixei de te amar
C#m                    G#m
É porque eu te amo
A                      E
Quando eu digo que não quero mais você
F#m                    B7
É porque eu te quero

[Pré-Refrão]
E                      E7
Eu tenho medo de te dar meu coração
A                      Am
E confessar que eu estou em tuas mãos
E          C#m         F#m         B7
Mas não posso imaginar o que vai ser de mim
E                      B7
Se eu te perder um dia

[Refrão]
E
E nessa loucura de dizer que não te quero
G#m
Vou negando as aparências, disfarçando as evidências
C#m                    A
Mas pra que viver fingindo, se eu não posso enganar
B7
Meu coração
E
Eu sei que te amo!`,
  },
  {
    id: 'song-4',
    title: 'Aquarela',
    artist: 'Toquinho',
    originalKey: 'G',
    transposeSteps: 0,
    capo: 0,
    bpm: 104,
    timeSignature: '4/4',
    tags: ['MPB', 'Acústico', 'Clássico'],
    notes: 'Capotraste opcional na 2ª casa se quiser cantar em A com formas de G.',
    isFavorite: false,
    createdAt: '2026-12-04T10:00:00Z',
    updatedAt: '2026-12-04T10:00:00Z',
    melody: `[G] B4:4 D5:4 G5:4 D5:4 | [G/B] B4:4 D5:4 G4:2 | [C] E4:4 G4:4 [D7] F#4:4 A4:4 | [G] G4:2 R:2 | [Em] G4:4 B4:4 E5:4 B4:4 | [C] C5:4 A4:4 [D7] F#4:2 | [G] G4:4 B4:4 D5:4 B4:4 | [G] G4:1`,
    content: `[Intro]
G   G7M   Am7   D7

[Verso 1]
G                 G/B
Numa folha qualquer
           C        D7        G
Eu desenho um sol amarelo
G                 G/B
E com cinco ou seis retas
            C       D7       G
É fácil fazer um castelo

[Verso 2]
G                 G/B
Corro o lápis em torno da mão
            C        D7      G
E me dou uma luva
G                 G/B
E se faço chover, com dois riscos
             C       D7      G
Tenho um guarda-chuva

[Refrão]
Em                Em7M
Se um pinguinho de tinta
              C         D7
Cai num pedacinho azul do papel
G                G/B
Num instante imagino
             C         D7       G
Uma linda gaivota a voar no céu`,
  },
  {
    id: 'song-5',
    title: 'Oceans (Where Feet May Fail)',
    artist: 'Hillsong United',
    originalKey: 'D',
    transposeSteps: 0,
    capo: 0,
    bpm: 66,
    timeSignature: '4/4',
    tags: ['Worship', 'Gospel', 'Dedilhado'],
    notes: 'Progressão constante Bm - A/C# - D - A - G no verso. Crescente na ponte.',
    isFavorite: false,
    createdAt: '2026-12-05T10:00:00Z',
    updatedAt: '2026-12-05T10:00:00Z',
    melody: `[Bm] F#4:4 B4:4 D5:4 B4:4 | [A/C#] E5:4 C#5:4 A4:2 | [D] F#4:4 A4:4 D5:4 A4:4 | [G] B4:2 G4:2 | [G] B4:4 D5:4 [D] A4:4 F#4:4 | [A] E4:2 C#4:2 | [G] G4:4 B4:4 [A] A4:4 C#5:4 | [Bm] B4:1`,
    content: `[Intro]
Bm   A/C#   D   A   G

[Verso 1]
Bm             A/C#      D
You call me out upon the waters
                  A              G
The great unknown where feet may fail
Bm              A/C#       D
And there I find You in the mystery
             A             G
In oceans deep my faith will stand

[Refrão]
G              D          A
And I will call upon Your name
G                 D          A
And keep my eyes above the waves
              G
When oceans rise
             D            A
My soul will rest in Your embrace
         G         A      Bm
For I am Yours and You are mine

[Ponte]
Bm             G
Spirit lead me where my trust is without borders
D                       A
Let me walk upon the waters wherever You would call me`,
  },
  {
    id: 'song-6',
    title: 'Sozinho',
    artist: 'Caetano Veloso',
    originalKey: 'G',
    transposeSteps: 0,
    capo: 2,
    bpm: 88,
    timeSignature: '4/4',
    tags: ['MPB', 'Violão', 'Romântica'],
    notes: 'Com capo na 2ª casa, soa em A usando shapes confortáveis de G.',
    isFavorite: false,
    createdAt: '2026-12-06T10:00:00Z',
    updatedAt: '2026-12-06T10:00:00Z',
    melody: `[G] D5:4 B4:4 G4:4 B4:4 | [G7M] F#4:2 D4:2 | [Am7] E4:4 G4:4 [D7] F#4:4 A4:4 | [G] G4:2 R:2 | [C] E5:4 C5:4 [D7] D5:4 A4:4 | [G] B4:4 G4:4 [Em] E4:2 | [Am7] C5:4 A4:4 [D7] F#4:4 D4:4 | [G] G4:1`,
    content: `[Intro]
G   G7M   C   D7

[Verso 1]
G                     G7M
Às vezes no silêncio da noite
Am7                   D7
Eu fico imaginando nós dois
G                     G7M
Eu fico ali sonhando acordado
Am7                   D7
Juntando o antes, o agora e o depois

[Pré-Refrão]
Bm                    Em
Por que você me deixa tão solto?
Am7                   D7
Por que você não cola em mim?
Bm                    Em
Tô me sentindo muito sozinho

[Refrão]
C                     D7
Não sou nem quero ser o seu dono
G            G/F#     Em
É que um carinho às vezes cai bem
Am7                   D7
Eu tenho meus desejos e planos secretos
G                     D7
Só abro pra você mais ninguém`,
  },
];

export const SAMPLE_SETLISTS: Setlist[] = [
  {
    id: 'setlist-1',
    name: 'Roda de Violão — Sexta à Noite',
    description: 'Clássicos que todo mundo canta junto do começo ao fim.',
    date: 'Sexta, 20h',
    songIds: ['song-2', 'song-1', 'song-3', 'song-4'],
    createdAt: '2026-12-01T12:00:00Z',
    updatedAt: '2026-12-01T12:00:00Z',
  },
  {
    id: 'setlist-2',
    name: 'Acústico MPB & Voz',
    description: 'Repertório mais leve e intimista para barzinho ou estudo.',
    date: 'Domingo, 18h',
    songIds: ['song-6', 'song-4', 'song-2'],
    createdAt: '2026-12-02T12:00:00Z',
    updatedAt: '2026-12-02T12:00:00Z',
  },
];
