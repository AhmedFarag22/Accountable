import pytest

from backend.auth.people import SAMPLE, name_of, person_from


@pytest.mark.parametrize(
    ("email", "name", "initials"),
    [
        ("jane.smith@acme.com", "Jane Smith", "JS"),
        ("jane-smith@acme.com", "Jane Smith", "JS"),
        ("jane_smith@acme.com", "Jane Smith", "JS"),
        ("jane.smith+crm@acme.com", "Jane Smith", "JS"),
        ("mary-ann.van_dyke@acme.com", "Mary Ann Van Dyke", "MD"),
        ("info@acme.com", "Info", "I"),
        ("JANE.smith@acme.com", "Jane Smith", "JS"),
        (".jane..smith.@acme.com", "Jane Smith", "JS"),
        ("élodie.o'neil@acme.com", "Élodie O'neil", "ÉO"),
    ],
)
def test_people_are_named_from_their_email(email, name, initials):
    person = person_from(email)
    assert (person.email, person.name, person.initials) == (email, name, initials)
    assert name_of(email) == name


def test_an_email_with_no_words_still_gives_a_name():
    for email in ("_@acme.com", "+crm@acme.com"):
        person = person_from(email)
        assert person.name and person.initials
        assert "acme" not in person.name


def test_sample_records_have_a_name_of_their_own():
    assert name_of(SAMPLE) == "Sample data"
