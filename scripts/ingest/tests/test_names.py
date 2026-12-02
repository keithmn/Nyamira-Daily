from ingestlib.names import FUZZY_THRESHOLD, match_name
from ingestlib.parse import AMBIGUOUS, EXACT, FAILED


def test_exact_after_normalising(register):
    for raw in ('Esise', 'ESISE WARD', 'Esise Ward.', ' esise '):
        m = match_name(raw, 'ward', register, county='nyamira')
        assert (m['value'], m['confidence']) == ('esise', EXACT), raw


def test_close_spelling_is_filled_but_flagged(register):
    m = match_name('Bogichoraa', 'ward', register, county='nyamira')
    assert m['value'] == 'bogichora'
    assert m['confidence'] == AMBIGUOUS
    assert m['score'] >= FUZZY_THRESHOLD and 'confirm' in m['note']


def test_below_threshold_is_never_guessed(register):
    m = match_name('Gesusu', 'ward', register, county='nyamira')
    assert m['value'] is None and m['confidence'] == FAILED
    assert m['suggestions'], 'the reviewer still sees the closest names'
    m = match_name('Nyamira Township Market', 'ward', register, county='nyamira')
    assert m['value'] is None and m['confidence'] == FAILED


def test_threshold_is_respected_exactly(register):
    # The same misspelling is accepted (flagged) at the default threshold and refused when the threshold is raised.
    assert match_name('Bogichoraa', 'ward', register, county='nyamira')['value'] == 'bogichora'
    m = match_name('Bogichoraa', 'ward', register, county='nyamira', threshold=0.99)
    assert m['value'] is None and m['confidence'] == FAILED


def test_matching_stays_inside_the_county(register):
    # A Kisii ward name never matches when the document is Nyamira's.
    m = match_name('Bomariba', 'ward', register, county='nyamira')
    assert m['value'] is None and m['confidence'] == FAILED
    assert match_name('Bomariba', 'ward', register, county='kisii')['value'] == 'bomariba'


def test_borabu_and_bomachoge_borabu_are_different(register):
    assert match_name('Borabu', 'constituency', register)['value'] == 'Borabu'
    assert match_name('Borabu', 'constituency', register)['county'] == 'nyamira'
    m = match_name('Bomachoge Borabu', 'constituency', register)
    assert (m['value'], m['county']) == ('Bomachoge Borabu', 'kisii')


def test_county_names(register):
    assert match_name('NYAMIRA', 'county', register)['value'] == 'nyamira'
    assert match_name('Kisii County', 'county', register)['value'] == 'kisii'
    assert match_name('Nairobi City', 'county', register)['confidence'] == FAILED
