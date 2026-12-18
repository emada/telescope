# Discovery pilot: REPORT

Status: **results** (run 2026-12-18T02:54:54.853Z)

Setup: 24 real films (Wikipedia lead + plot, up to 3,000 chars each, see films-sample.json); embeddings `voyage-4-large` via https://api.voyageai.com/v1/embeddings (dimension 1024, input_type document/query); cosine top-12 shortlist; Claude `claude-opus-5-5` (effort low) picks up to 5 and explains. Refinement embeds the whole conversation and tells Claude which films were already shown.

Embedding endpoint note: https://ai.mongodb.com/v1/embeddings returned 403 (the key is not a MongoDB Atlas key); fell back to https://api.voyageai.com/v1/embeddings.

Timings: Wikipedia fetch 1 ms (cached after first run); embedding 24 documents 1291 ms (12988 tokens).

## Initial request

> Films about people who abandon conventional lives to pursue something meaningful. Philosophical rather than motivational, preferably lesser-known films.

Timings: query embedding 952 ms, Claude 7542 ms, total 8496 ms. Claude tokens: in 6913, out 629. Picks outside the shortlist: 0.

Embedding ranking (top 12 = shortlist): 1. The Turin Horse (0.378); 2. Kings of the Road (0.376); 3. Vagabond (1985 film) (0.376); 4. A Hidden Life (0.367); 5. Into the Wild (film) (0.361); 6. Into Great Silence (0.361); 7. Wild Strawberries (film) (0.353); 8. Stalker (1979 film) (0.347); 9. Taste of Cherry (0.346); 10. Happy as Lazzaro (0.339); 11. Ikiru (0.329); 12. Le quattro volte (0.328). Bottom 3: Amélie (0.200); The Hangover (0.126); Mad Max: Fury Road (0.109).

Picks:

- **[Vagabond (1985 film)](https://en.wikipedia.org/wiki/Vagabond_(1985_film))**: Mona leaves her life as a secretary in Paris to seek freedom and life without responsibility, wandering the Languedoc wine country through one hard winter. Varda frames her story through flashbacks and interviews with the people she met, so the film studies her choice from the outside and never turns it into a triumphant arc. It is philosophical and unsentimental, the opposite of motivational.
- **[Kings of the Road](https://en.wikipedia.org/wiki/Kings_of_the_Road)**: After a half-hearted suicide attempt and the end of his marriage, Robert drops his life and rides along with Bruno, who drifts down the East German border repairing equipment in worn-out cinemas. The film spends its time on near-silent wandering and on the despair of the people they meet, which makes it a meditative look at rootlessness. It is the least-known part of Wenders' road trilogy.
- **[Into Great Silence](https://en.wikipedia.org/wiki/Into_Great_Silence)**: This documentary follows Carthusian monks at the Grande Chartreuse, men who have given up ordinary life for a cloistered, contemplative one high in the French Alps. It observes their everyday routines closely and lets the meaning of that choice come through slowly. It is about as far from motivational filmmaking as you can get.
- **[Le quattro volte](https://en.wikipedia.org/wiki/Le_quattro_volte)**: In a remote Calabrian mountain town, an old goatherd lives far outside modern life, and the film follows a cycle through human, animal, plant and mineral 'turns' based on Pythagoras's idea of metempsychosis. It treats a simple, withdrawn existence as part of a larger order rather than as a personal quest. It is an obscure, deeply philosophical choice.
- **[Into the Wild (film)](https://en.wikipedia.org/wiki/Into_the_Wild_(film))**: Chris McCandless destroys his credit cards and ID, gives his savings to Oxfam and walks away from society to live in the Alaskan wilderness. It is the best-known film here, but its isolation and unpreparedness give it a more sobering, reflective edge than a typical inspirational story.

## Refined request

> Something more introspective, less adventurous, and preferably European.

Timings: query embedding 328 ms, Claude 9169 ms, total 9498 ms. Claude tokens: in 6857, out 916. Picks outside the shortlist: 0.

Embedding ranking (top 12 = shortlist): 1. Into Great Silence (0.412); 2. Vagabond (1985 film) (0.406); 3. The Turin Horse (0.404); 4. Kings of the Road (0.384); 5. Wild Strawberries (film) (0.380); 6. A Hidden Life (0.370); 7. Taste of Cherry (0.359); 8. Of Gods and Men (film) (0.356); 9. Le Havre (film) (0.349); 10. Happy as Lazzaro (0.342); 11. The Way (2010 film) (0.339); 12. Le quattro volte (0.336). Bottom 3: Nomadland (0.227); The Hangover (0.105); Mad Max: Fury Road (0.053).

Picks:

- **[Of Gods and Men (film)](https://en.wikipedia.org/wiki/Of_Gods_and_Men_(film))**: A French drama about nine Cistercian monks who left ordinary life for prayer and service in an Algerian monastery. When violence threatens, they must quietly decide whether to stay or flee. It is a contemplative look at commitment and meaning, built around their peaceful routine rather than adventure.
- **[Le Havre (film)](https://en.wikipedia.org/wiki/Le_Havre_(film))**: Marcel Marx, a former bohemian writer, has given up his literary ambitions for a simple life as a shoeshiner in the French port city of Le Havre. Aki Kaurismäki's gentle, understated European film finds meaning in that modest existence and in a quiet act of decency toward an immigrant child, without ever becoming motivational.
- **[The Turin Horse](https://en.wikipedia.org/wiki/The_Turin_Horse)**: Béla Tarr's black-and-white Hungarian film, told in only 30 long takes, follows the repetitive daily lives of a horse-owner and his daughter. It opens with Nietzsche's breakdown and leans fully into philosophical austerity. It is one of the most inward-looking and least adventurous options here, though it is more about stripped-down existence than about choosing a new path.
- **[Wild Strawberries (film)](https://en.wikipedia.org/wiki/Wild_Strawberries_(film))**: In Bergman's Swedish classic, an elderly professor is forced by dreams, memories and approaching death to reevaluate the life he has lived. It is deeply introspective and explores existence and regret. It is better known than the other picks, but fits the reflective, philosophical mood closely.

