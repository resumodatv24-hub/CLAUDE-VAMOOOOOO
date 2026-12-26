#!/usr/bin/env python3
"""Count sung syllables in English lyrics, line by line.

Usage: python count_syllables.py lyrics.txt     (or pipe lyrics on stdin)
Prints each line's count with the words split, and flags words whose count
depends on accent or delivery (fire, every, I'ma...) as a range.
Uses the CMU dictionary when the `pronouncing` package is installed;
otherwise a spelling-based estimate that is right for most words.
Always sanity-check flagged words by ear.
"""
import re
import sys

# Words whose sung count varies with accent or delivery: (low, high).
VARIABLE = {
    "fire": (1, 2), "fires": (1, 2), "hour": (1, 2), "hours": (1, 2), "our": (1, 2), "flower": (1, 2),
    "flowers": (1, 2), "power": (1, 2), "tower": (1, 2), "shower": (1, 2), "desire": (2, 3), "higher": (1, 2),
    "tired": (1, 2), "liar": (1, 2), "real": (1, 2), "really": (2, 3), "every": (2, 3), "everything": (3, 4),
    "everybody": (3, 4), "evening": (2, 3), "different": (2, 3), "family": (2, 3), "camera": (2, 3),
    "chocolate": (2, 3), "interest": (2, 3), "memory": (2, 3), "i'ma": (1, 2), "imma": (1, 2),
    "been": (1, 1), "heaven": (1, 2), "even": (1, 2), "being": (1, 2), "lion": (1, 2), "poem": (1, 2),
    "world": (1, 1), "girl": (1, 2), "squirrel": (1, 2), "toward": (1, 2), "towards": (1, 2),
    "cruel": (1, 2), "jewel": (1, 2), "violent": (2, 3), "quiet": (2, 2),
}
# Fixed counts the spelling rules get wrong.
FIXED = {
    "the": 1, "are": 1, "were": 1, "there": 1, "where": 1, "here": 1, "there's": 1, "where's": 1, "we're": 1,
    "they're": 1, "you're": 1, "i'm": 1, "i've": 1, "i'll": 1, "i'd": 1, "cause": 1, "'cause": 1, "cuz": 1,
    "gonna": 2, "wanna": 2, "gotta": 2, "lemme": 2, "gimme": 2, "ain't": 1, "y'all": 1, "o'er": 1,
    "someone": 2, "somebody": 3, "something": 2, "sometimes": 2, "somewhere": 2, "everyone": 3,
    "anyone": 3, "maybe": 2, "baby": 2, "lady": 2, "money": 2, "honey": 2, "people": 2, "little": 2,
    "minute": 2, "minutes": 2, "business": 2, "idea": 3, "create": 2, "created": 3, "naive": 2,
    "area": 3, "video": 3, "radio": 3, "stereo": 3, "piano": 3, "via": 2, "science": 2, "client": 2,
    "poet": 2, "quiet": 2, "diet": 2, "riot": 2, "lyric": 2, "lyrics": 2, "rhythm": 2, "rhythms": 2,
    "every": 2, "whole": 1, "smile": 1, "while": 1, "alone": 2, "made": 1, "came": 1, "fate": 1,
    "ocean": 2, "ruin": 2, "fluid": 2, "doing": 2, "going": 2, "knowing": 2, "showing": 2, "seeing": 2,
    "being": 2, "saying": 2, "playing": 2, "staying": 2, "buying": 2, "trying": 2, "crying": 2, "dying": 2,
    "flying": 2, "lying": 2, "dyin'": 2, "tryin'": 2, "cryin'": 2, "fire": 1, "hour": 1, "our": 1,
    "everybody": 4, "everything": 3, "evening": 2, "different": 2, "family": 3, "children": 2,
    "million": 2, "millions": 2, "billion": 2, "billions": 2, "i'ma": 2, "imma": 2, "used": 1,
    "loved": 1, "moved": 1, "lived": 1, "named": 1, "changed": 1, "danced": 1, "breathed": 1,
}


def estimate(word):
    w = word.lower().strip("'")
    if not w:
        return 0
    if w in FIXED:
        return FIXED[w]
    if w.endswith("in'"):
        return estimate(w[:-1] + "g")
    w = w.replace("'", "")
    if len(w) <= 3:
        return 1
    v = re.findall(r"[aeiouy]+", w)
    n = len(v)
    if w.endswith("e") and not w.endswith(("le", "ee", "ye")) and n > 1:
        n -= 1                                     # silent final e: make, late
    elif w.endswith("le") and len(w) > 2 and w[-3] in "aeiouy":
        n -= 1                                     # mile, whole (but not table)
    if w.endswith("es") and not re.search(r"(s|x|z|ch|sh|g|c|[^aeiou]l)es$", w) and n > 1:
        n -= 1                                     # makes, times (not kisses, places)
    if w.endswith("ed") and not w.endswith(("ted", "ded")) and n > 1:
        n -= 1                                     # walked, called (not wanted, needed)
    if re.search(r"[^aeiou]e(ly|ment|ments|ful|less|ness)$", w):
        n -= 1                                     # lovely, homeless, movement
    # vowel pairs sung as two syllables (period, studio, via, react), but not -tion, -sion, -cial, -ious
    n += len(re.findall(r"[^aeioucstgx]ia|[^cstgx]io(?!n|us)|eo|ua|uo|iu|ea(?=ct|t[eo])|ie(?=nc)", w))
    return max(1, n)


try:
    import pronouncing

    def count(word):
        p = pronouncing.phones_for_word(word.lower().replace("in'", "ing"))
        return pronouncing.syllable_count(p[0]) if p else estimate(word)
except ImportError:
    count = estimate


def line_report(line):
    words = re.findall(r"[A-Za-z']+(?:-[A-Za-z']+)*", line)
    lo = hi = 0
    parts = []
    for w in words:
        for piece in w.split("-"):
            k = piece.lower().strip("'")
            if k in VARIABLE:
                a, b = VARIABLE[k]
                lo, hi = lo + a, hi + b
                parts.append(f"{piece}({a}-{b})" if a != b else f"{piece}({a})")
            else:
                c = count(piece)
                lo, hi = lo + c, hi + c
                parts.append(f"{piece}({c})")
    return lo, hi, " ".join(parts)


def main():
    text = open(sys.argv[1], encoding="utf-8").read() if len(sys.argv) > 1 else sys.stdin.read()
    for i, line in enumerate(text.splitlines(), 1):
        if not line.strip() or re.match(r"\s*\[.*\]\s*$", line):
            continue
        lo, hi, parts = line_report(line)
        total = str(lo) if lo == hi else f"{lo}-{hi}"
        print(f"{i:>3} | {total:>5} | {parts}")
    print("\nRanges mark words that change with accent or delivery; confirm those by ear.")


if __name__ == "__main__":
    main()
