# Zebra Path demo release notes

## Local model comparison, December 10, 2026

The demo uses MedGemma 2 26B-A4B. After the initial download, a researcher can analyse a new note offline without sending it to a hosted AI service or paying per case.

We also tried E4B to see what a smaller download buys on the same laptop. The model file was 3.55 GB versus 10.01 GB for 26B-A4B. Each model read the same ten English-language demo notes with the same Relate graph and `UD-IQ2_M` quantization. We used the note alone, before answering any follow-up questions.

The table gives the position of each story's expected disease in the ranking the app could display. E4B placed it in the top three for four of ten stories. The default model did so for all ten.

| Demo note | 26B-A4B rank | E4B rank |
|---|---:|---|
| Tall boy, 12, long fingers | 1 | No ranking |
| Toddler, chest infections | 1 | 1 |
| 42, twitching and forgetting | 1 | No ranking |
| Girl, 3, lost her words | 1 | No ranking |
| 28, stretchy skin, loose joints | 3 | 2, graph order |
| Boy, 5, always hungry | 1 | 1 |
| Man, 22, tremor and liver | 1 | No ranking |
| 67, numb feet, thick heart | 1 | No ranking |
| 61, migraines and strokes | 1 | 2 |
| Girl, 4, happy, no words | 1 | 6, graph order |

"No ranking" means the app could not use the model's extraction. "Graph order" means extraction succeeded, but the model's reranking reply was unusable, so the app showed Relate's ranking. The ten notes and their expected disease IDs are in [patients.json](patients.json).
