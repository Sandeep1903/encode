# Spend It Right — Runtime Package

This package contains the runtime components and data needed by the existing Spend It Right inference engine, plus the topic-refinement classifier.

## Important paths
- `models/trend.pkl`, `models/intel.pkl`, `models/audit.pkl`: trained core models.
- `outputs/topic_refinement/topic_classifier.pkl`: Logistic Regression topic classifier.
- `outputs/topic_refinement/classifier_metadata.json`: records the embedding model ID and pinned revision.
- `sir/topic_refinement.py`: topic-refinement implementation.

## Embedding model
The embedding encoder is **not embedded in the pickle**. The metadata identifies `intfloat/multilingual-e5-small` at revision `614241f622f53c4eeff9890bdc4f31cfecc418b3`. Install the requirements and ensure the runtime can download/cache that model from Hugging Face, or provision the exact revision in your deployment environment.

## Frozen data
Do not edit the five frozen input files in `data/` without retraining/re-freezing the models: `posts.csv`, `creators.csv`, `source.json`, `topics.json`, and `brief.json`. The inference engine verifies their hashes.

## API integration
Keep this `spend_it_right/` directory as a sibling of your existing `frontend/`, `backend/`, and `ml_api/` directories. Set `SIR_ROOT` to this directory when starting the Python API.

The topic classifier is stored at its original expected path under `outputs/topic_refinement/`; it is not moved into `models/`.
