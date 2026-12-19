# Imported demo profile

Source: `backend/data/demo-learning-data.csv` (user-provided).

- Profile: `profile_001` / Your Student Profile
- Folder: College - Semester 4 — Operating System, Algorithms, Discrete Mathematics, Computer Network
- Folder: Individual Learning — Java, Git, Artificial Intelligence
- Rows: 140 topic records (20 per subject)
- Initial states in the CSV: 14 completed, 6 in progress, 120 not started
- Fields retained: chapter/topic order, status, progress, priority, demo flag, notes, explanations, learning flow, Mermaid diagram source, two question/answer flashcard pairs, completion note, last studied.

The import is a faithful copy. Empty CSV cells remain empty; the app does not fabricate missing notes, explanations or flashcards.
