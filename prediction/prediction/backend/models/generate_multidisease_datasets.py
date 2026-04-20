"""
Generate disease-specific synthetic datasets for model training.

This is used when curated external datasets are not available locally.
Each dataset preserves the expected 8-column schema required by the
current preprocessing and inference pipeline.
"""

import os
import numpy as np
import pandas as pd


RNG = np.random.default_rng(42)


def _sigmoid(x):
    return 1 / (1 + np.exp(-x))


def _write_dataset(path, df):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    df.to_csv(path, index=False)
    print(f"[OK] Wrote {len(df)} rows -> {path}")


def generate_heart_dataset(path, n_samples=1800):
    # Column names intentionally match the existing pipeline contract.
    # Feature meanings are remapped for heart profile:
    # Pregnancies->Age, Glucose->Sex, BloodPressure->ChestPainType,
    # SkinThickness->RestingBP, Insulin->Cholesterol,
    # BMI->FastingBS, DiabetesPedigreeFunction->MaxHR, Age->ExerciseAngina
    age = RNG.integers(28, 86, n_samples)
    sex = RNG.integers(0, 2, n_samples)
    chest_pain = RNG.integers(0, 4, n_samples)
    resting_bp = np.clip(RNG.normal(132, 20, n_samples), 90, 210)
    cholesterol = np.clip(RNG.normal(232, 52, n_samples), 120, 420)
    fasting_bs = RNG.integers(0, 2, n_samples)
    max_hr = np.clip(RNG.normal(148, 26, n_samples), 70, 210)
    exercise_angina = RNG.integers(0, 2, n_samples)

    risk_score = (
        0.05 * (age - 50)
        + 0.9 * fasting_bs
        + 1.2 * exercise_angina
        + 0.03 * (resting_bp - 130)
        + 0.015 * (cholesterol - 220)
        + 0.45 * chest_pain
        - 0.02 * (max_hr - 145)
        + RNG.normal(0, 1.0, n_samples)
    )
    outcome = (_sigmoid(risk_score) > 0.52).astype(int)

    df = pd.DataFrame(
        {
            "Pregnancies": age,
            "Glucose": sex,
            "BloodPressure": chest_pain,
            "SkinThickness": np.round(resting_bp, 2),
            "Insulin": np.round(cholesterol, 2),
            "BMI": fasting_bs,
            "DiabetesPedigreeFunction": np.round(max_hr, 2),
            "Age": exercise_angina,
            "Outcome": outcome,
        }
    )
    _write_dataset(path, df)


def generate_mental_dataset(path, n_samples=1800):
    # Feature meanings remapped for mental profile:
    # Pregnancies->Age, Glucose->Gender, BloodPressure->FamilyHistory,
    # SkinThickness->WorkInterfere, Insulin->SleepHours, BMI->StressLevel,
    # DiabetesPedigreeFunction->SocialSupport, Age->TreatmentSeeking
    age = RNG.integers(16, 72, n_samples)
    gender = RNG.integers(0, 3, n_samples)
    family_history = RNG.integers(0, 2, n_samples)
    work_interfere = RNG.integers(0, 4, n_samples)
    sleep_hours = np.clip(RNG.normal(6.5, 1.6, n_samples), 2.5, 10.5)
    stress_level = np.clip(RNG.normal(6.0, 2.2, n_samples), 1, 10)
    social_support = np.clip(RNG.normal(5.5, 2.4, n_samples), 1, 10)
    treatment_seeking = RNG.integers(0, 2, n_samples)

    risk_score = (
        1.4 * family_history
        + 0.8 * work_interfere
        + 0.7 * (stress_level - 5.0)
        - 0.9 * (sleep_hours - 6.5)
        - 0.6 * (social_support - 5.0)
        + 0.25 * treatment_seeking
        + 0.01 * (age - 35)
        + RNG.normal(0, 0.9, n_samples)
    )
    outcome = (_sigmoid(risk_score) > 0.50).astype(int)

    df = pd.DataFrame(
        {
            "Pregnancies": age,
            "Glucose": gender,
            "BloodPressure": family_history,
            "SkinThickness": work_interfere,
            "Insulin": np.round(sleep_hours, 2),
            "BMI": np.round(stress_level, 2),
            "DiabetesPedigreeFunction": np.round(social_support, 2),
            "Age": treatment_seeking,
            "Outcome": outcome,
        }
    )
    _write_dataset(path, df)


def main():
    base_dir = os.path.join(os.path.dirname(__file__), "..", "datasets")
    generate_heart_dataset(os.path.join(base_dir, "heart.csv"))
    generate_mental_dataset(os.path.join(base_dir, "mental.csv"))
    print("[OK] Synthetic multi-disease datasets generated.")


if __name__ == "__main__":
    main()
