import random

import jiwer
import pytest

from sfs.metrics import align, cer, corpus_counts, edit_distance, edit_distance_table, error_counts, wer


def test_edit_distance_classics():
    assert edit_distance("kitten", "sitting") == 3
    assert edit_distance("", "abc") == 3
    assert edit_distance("abc", "") == 3
    assert edit_distance("same", "same") == 0
    assert edit_distance([1, 2, 3], [1, 3]) == 1
    D = edit_distance_table("ab", "b")
    assert len(D) == 3 and len(D[0]) == 2 and D[2][1] == 1


def test_align_labels_every_operation():
    ref = "one two three four five six seven".split()
    hyp = "one too three five six seven eight".split()          # only one cheapest alignment
    ops = align(ref, hyp)
    kinds = [o.op for o in ops]
    assert kinds.count("sub") == 1 and kinds.count("del") == 1 and kinds.count("ins") == 1
    assert [o.ref for o in ops if o.ref is not None] == ref
    assert [o.hyp for o in ops if o.hyp is not None] == hyp
    c = error_counts(ref, hyp)
    assert (c.hits, c.substitutions, c.deletions, c.insertions) == (5, 1, 1, 1)
    assert c.errors == edit_distance(ref, hyp) and c.ref_length == len(ref)


def random_sentence(rng, words):
    return " ".join(rng.choice(words) for _ in range(rng.randint(1, 12)))


def test_wer_and_cer_match_jiwer():
    rng = random.Random(0)
    words = "a an the cat dog sat mat on in यह है नमस्ते".split()
    refs = [random_sentence(rng, words) for _ in range(200)]
    hyps = [random_sentence(rng, words) if rng.random() < 0.5 else r for r in refs]
    assert wer(refs, hyps) == pytest.approx(jiwer.wer(refs, hyps))
    assert cer(refs, hyps) == pytest.approx(jiwer.cer(refs, hyps))
    out = jiwer.process_words(refs, hyps)
    c = corpus_counts(refs, hyps)
    assert (c.hits, c.substitutions, c.deletions, c.insertions) == (out.hits, out.substitutions, out.deletions,
                                                                     out.insertions)


def test_wer_single_strings_and_errors():
    assert wer("a b c d", "a x c") == pytest.approx(0.5)
    assert cer("abcd", "abcd") == 0.0
    with pytest.raises(ValueError):
        wer(["a"], ["a", "b"])
