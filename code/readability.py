from math import floor
from string import ascii_letters

from cs50 import get_string


def main():
    text = get_string("Text: ")
    if text is None:
        return

    words = len(text.split())

    if words == 0:
        print("Before Grade 1")
        return

    letters = sum(character in ascii_letters for character in text)
    sentences = sum(character in ".!?" for character in text)
    letters_per_100_words = letters / words * 100
    sentences_per_100_words = sentences / words * 100
    index = (
        0.0588 * letters_per_100_words
        - 0.296 * sentences_per_100_words
        - 15.8
    )

    grade = floor(index + 0.5)

    if grade < 1:
        print("Before Grade 1")
    elif grade >= 16:
        print("Grade 16+")
    else:
        print(f"Grade {grade}")


if __name__ == "__main__":
    main()
