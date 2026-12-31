import pytest

from src.utils.language_guess import guess_language

SAMPLES = {
    "en": "The school opens again on Monday after the winter break. Classes start at half past eight as before, and the gate closes ten minutes later. Please send a water bottle, because the morning assembly is still outdoors.",
    "fr": "L'école ouvre de nouveau lundi après les vacances. Les cours commencent à huit heures et demie, et la porte ferme dix minutes plus tard. Les enfants qui prennent le bus attendent dans la cour avec une personne de l'école.",
    "de": "Die Schule beginnt am Montag nach den Ferien wieder. Der Unterricht fängt um halb neun an, und das Tor schließt zehn Minuten später. Bitte geben Sie den Kindern eine Flasche Wasser mit, denn die Feier ist auch im Freien nicht kurz.",
    "es": "La escuela abre de nuevo el lunes después de las vacaciones. Las clases empiezan a las ocho y media, y la puerta se cierra diez minutos más tarde. Los niños que van en autobús esperan en el patio con una persona del centro.",
    "pt": "A escola abre de novo na segunda-feira depois das férias. As aulas começam às oito e meia e o portão fecha dez minutos mais tarde. Os alunos que vêm de autocarro não esperam na rua, mas em uma sala com os professores da escola.",
    "nl": "De school gaat op maandag weer open na de vakantie. De lessen beginnen om half negen en het hek sluit tien minuten later. Kinderen die met de bus gaan wachten op het plein, en een van de leraren is er ook voor hen, zodat het niet druk wordt.",
    "ta": "பள்ளி திங்கட்கிழமை மீண்டும் திறக்கிறது.",
    "hi": "स्कूल सोमवार को फिर से खुल रहा है और कक्षाएँ सुबह शुरू होंगी।",
    "mr": "शाळा सोमवारी पुन्हा सुरू होत आहे आणि वर्ग सकाळी सुरू होतील.",
    "ur": "اسکول پیر کے روز دوبارہ کھل رہا ہے اور بچے صبح آئیں گے۔",
    "ja": "学校は月曜日にまた始まります。",
}


@pytest.mark.parametrize("code", SAMPLES)
def test_each_language_is_recognised(code):
    assert guess_language(SAMPLES[code]) == code


@pytest.mark.parametrize("text", ["", "12 34 56", "Rs 6,500 Rs 1,200", "Invoice 2027 Total"])
def test_no_guess_without_evidence(text):
    assert guess_language(text) is None
