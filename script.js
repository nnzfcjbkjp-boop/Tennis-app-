const isBeginschermApp =
    window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;

if (isBeginschermApp) {
    document.documentElement.classList.add('standalone-mode');
} 

const SUPABASE_URL =
"https://oneuwiyyzhwuckgcviia.supabase.co";

const SUPABASE_KEY =
"sb_publishable_BsmW4mxxdg1xV7sIwz0efA_x3TjJ7Sy";

const supabaseClient =
window.supabase.createClient(
 SUPABASE_URL,
 SUPABASE_KEY
);

// =========================
// Instellingen
// =========================

let priveTarief =
    Number(localStorage.getItem("priveTarief") ?? 0);

let groepTarief =
    Number(localStorage.getItem("groepTarief") ?? 0);
let btwPercentage =
    Number(localStorage.getItem("btwPercentage")) || 21;
let appNaam =
    localStorage.getItem("appNaam") || "Mijn lesadministratie 📋";
let seizoenWeken =
    Number(localStorage.getItem("seizoenWeken")) || 40;
let actiefSeizoen = null;
let alleSeizoenen = [];
let categorieen = [];
let geselecteerdeCategorie = null;
let geselecteerdeUitvalCategorie = null;
let teBewerkenCategorieId = null;
let financieelSeizoenId = "actief";
let voortgangSeizoenId = "actief";
let lessen =
    JSON.parse(localStorage.getItem("lessen")) || [];
    
    let activiteiten =
    JSON.parse(localStorage.getItem("activiteiten")) || [];
    
// Kalender
const kalenderNu = new Date();

let kalenderJaar = kalenderNu.getFullYear();
let kalenderMaand = kalenderNu.getMonth();
let geselecteerdeKalenderDatum = datumNaarString(kalenderNu);
let kalenderOpen = true;
let kalenderWeergave = "week";
let kalenderVandaagBeheerOpen = false;

// Dashboard maandselectie
const dashboardNu = new Date();

let dashboardJaar = dashboardNu.getFullYear();
let dashboardMaand = dashboardNu.getMonth();

let alleLessenOpen = false;

let openDagen = {
    maandag: false,
    dinsdag: false,
    woensdag: false,
    donderdag: false,
    vrijdag: false,
    zaterdag: false,
    zondag: false
};

let openDatums = {};

let openSeizoensDagen = {
    maandag: false,
    dinsdag: false,
    woensdag: false,
    donderdag: false,
    vrijdag: false,
    zaterdag: false,
    zondag: false
};

let openKalenderBewerkLes = null;
let openKalenderBewerkActiviteit = null;
let openKalenderNotitie = null;
let openKalenderActies = null;
let openKalenderActiviteitActies = null;
let blokRegistratieBezig = false;

// =========================
// Gebruikersonboarding
// =========================

let gebruikersOnboarding = null;
let huidigeGebruiker = null;

async function laadGebruikersOnboarding(user = huidigeGebruiker) {

    if (!user) {
        console.error("Geen ingelogde gebruiker beschikbaar voor onboarding.");
        return false;
    }

    const { data, error } = await supabaseClient
        .from("GebruikersInstellingen")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

    if (error) {
        console.error("Onboardingstatus ophalen mislukt:", error);
        return false;
    }

    if (!data) {

        const { data: nieuweInstelling, error: insertError } =
            await supabaseClient
                .from("GebruikersInstellingen")
                .insert({
                    user_id: user.id,
                    intro_gezien: false,
                    intro_overgeslagen: false,
                    aangemaakt_op: new Date().toISOString(),
                    bijgewerkt_op: new Date().toISOString()
                })
                .select()
                .single();

        if (insertError) {
            console.error("Onboardingstatus aanmaken mislukt:", insertError);
            return false;
        }

        gebruikersOnboarding = nieuweInstelling;

    } else {

        gebruikersOnboarding = data;
    }

    console.log("Gebruikersonboarding geladen:", gebruikersOnboarding);

    return true;
}


async function rondIntroductieAf(overgeslagen) {

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        toonMelding("Je moet ingelogd zijn.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De introductie kon niet worden opgeslagen.");
    return;
}

    const { error } = await supabaseClient
        .from("GebruikersInstellingen")
        .update({
            intro_gezien: true,
            intro_overgeslagen: overgeslagen,
            bijgewerkt_op: new Date().toISOString()
        })
        .eq("user_id", user.id);

    if (error) {
        console.error("Introductie opslaan mislukt:", error);
        toonMelding("Introductie kon niet worden opgeslagen.");
        return;
    }

    gebruikersOnboarding.intro_gezien = true;
    gebruikersOnboarding.intro_overgeslagen = overgeslagen;

    const popup = document.getElementById("seizoenOnboarding");

    if (popup) {
        popup.style.display = "none";
    }

    toonMelding(
        overgeslagen
            ? "Introductie overgeslagen."
            : "Welkom! Je kunt aan de slag."
    );
}

// =========================
// Opstarten
// =========================

window.onload = async function () {
    const loginScherm = document.getElementById("loginScherm");
    const appContainer = document.querySelector(".container");

    const { data: { session }, error } =
    await supabaseClient.auth.getSession();

    
if (error || !session) {
    huidigeGebruiker = null;
    loginScherm.style.display = "flex";
    appContainer.style.display = "none";
    return;
}

// Ingelogde gebruiker centraal beschikbaar maken
huidigeGebruiker = session.user;

// Laadscherm tonen tijdens het opstarten
const laadScherm = document.getElementById("laadScherm");

if (laadScherm) {
    laadScherm.classList.add("zichtbaar");
}

try {

    loginScherm.style.display = "none";
    appContainer.style.display = "";

    document.getElementById("appNaamTitel").textContent = appNaam;
    document.title = appNaam;

    document.getElementById("seizoenWeken").value = seizoenWeken;

    toonDatum();

// Controleren of een gepland seizoen geactiveerd moet worden
const { data: overgangData, error: overgangError } =
    await supabaseClient.rpc("activeer_gepland_seizoen");

if (overgangError) {
    console.error("Seizoensovergang mislukt:", overgangError);
    toonMelding("Seizoenscontrole mislukt. Vernieuw de app.");
    return;
}

console.log("Seizoenscontrole:", overgangData);
// Onafhankelijke gegevens gelijktijdig laden
const laadResultaten = await Promise.all([
    laadLessenUitSupabase(),
    laadActiviteitenUitSupabase(),
    laadInstellingenUitSupabase()
]);

if (laadResultaten.some(resultaat => resultaat !== true)) {
    console.error("Opstarten afgebroken: niet alle gegevens konden worden geladen.");
    toonMelding("Gegevens laden mislukt. Vernieuw de app.");
    return;
}

// Afhankelijke gegevens in de juiste volgorde laden

const standaardCategorieenGeladen =
    await maakStandaardCategorieenAan();

if (standaardCategorieenGeladen !== true) {
    console.error("Standaardcategorieën laden mislukt.");
    toonMelding("Categorieën laden mislukt. Vernieuw de app.");
    return;
}

const categorieenGeladen =
    await laadCategorieenUitSupabase();

if (categorieenGeladen !== true) {
    console.error("Categorieën laden mislukt.");
    toonMelding("Categorieën laden mislukt. Vernieuw de app.");
    return;
}

const actiefSeizoenGeladen =
    await laadActiefSeizoenUitSupabase();

if (actiefSeizoenGeladen !== true) {
    console.error("Actief seizoen laden mislukt.");
    toonMelding("Seizoensgegevens laden mislukt. Vernieuw de app.");
    return;
}

const eerdereSeizoenenGeladen =
    await laadEerdereSeizoenen();

if (eerdereSeizoenenGeladen !== true) {
    console.error("Eerdere seizoenen laden mislukt.");
    toonMelding("Seizoensgegevens laden mislukt. Vernieuw de app.");
    return;
}
    
// Onboardingstatus ophalen
const onboardingGeladen = await laadGebruikersOnboarding();

if (onboardingGeladen !== true) {
    console.error("Onboardingstatus kon niet worden geladen.");
    toonMelding("Instellingen laden mislukt. Vernieuw de app.");
    return;
}

// Welkomstintroductie alleen tonen bij eerste gebruik
const introPopup = document.getElementById("seizoenOnboarding");

if (introPopup) {
    introPopup.style.display =
        gebruikersOnboarding &&
        gebruikersOnboarding.intro_gezien === false
            ? "flex"
            : "none";
}

updateDashboard();

// Resetknop koppelen
const resetKnop = document.getElementById("beheerResetKnop");

if (resetKnop) {
    resetKnop.addEventListener("click", resetAdministratie);
}

} finally {

    // Laadscherm altijd verbergen, ook bij een fout
    if (laadScherm) {
        laadScherm.classList.remove("zichtbaar");
    }

}

};

// =========================
// Les verwijderen
// =========================
async function verwijderLes(index) {

    const lessenVandaag =
        lessen.filter(
            les => les.datum === vandaag()
        );

    const les =
        lessenVandaag[index];

    if (!les || !les.id) {
        toonMelding("Les niet gevonden.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De les kon niet worden verwijderd.");
    return;
}

    const verwijderd =
        await verwijderLesUitSupabase(les.id);

    if (!verwijderd) {
        toonMelding("Les verwijderen mislukt.");
        return;
    }

    const origineelIndex =
        lessen.indexOf(les);

    if (origineelIndex !== -1) {
        lessen.splice(origineelIndex, 1);
    }

    opslaan();
    updateDashboard();

    toonMelding("Les verwijderd.");
}

async function verwijderLesUitKalender(index) {

    const bevestiging = confirm(
        "Weet je zeker dat je deze les wilt verwijderen?"
    );

    if (!bevestiging) return;

    if (index < 0 || index >= lessen.length) return;

    const les = lessen[index];

    if (!les?.id) {
        toonMelding("Les niet gevonden.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De les kon niet worden verwijderd.");
    return;
    }

    const verwijderd = await verwijderLesUitSupabase(les.id);

    if (!verwijderd) {
        toonMelding("Les verwijderen mislukt.");
        return;
    }

    lessen.splice(index, 1);

    opslaan();
    updateDashboard();

    toonMelding("Les verwijderd");
}


async function verwijderActiviteitUitKalender(index) {

    const bevestiging = confirm(
        "Weet je zeker dat je deze activiteit wilt verwijderen?"
    );

    if (!bevestiging) return;

    if (index < 0 || index >= activiteiten.length) return;

    const activiteit = activiteiten[index];

    if (!activiteit?.id) {
        toonMelding("Activiteit niet gevonden.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De activiteit kon niet worden verwijderd.");
    return;
    }

    const verwijderd =
        await verwijderActiviteitUitSupabase(activiteit.id);

    if (!verwijderd) {
        toonMelding("Activiteit verwijderen mislukt.");
        return;
    }

    activiteiten.splice(index, 1);

    opslaanActiviteiten();
    updateDashboard();

    toonMelding("Activiteit verwijderd");
}

function toonMelding(tekst) {

    const melding =
        document.getElementById(
            "toastMelding"
        );

    melding.innerText =
        tekst;

    melding.classList.add(
        "show"
    );

    setTimeout(() => {

        melding.classList.remove(
            "show"
        );

    }, 1800);
}

function toggleAlleLessen() {

    alleLessenOpen =
        !alleLessenOpen;

    updateDashboard();
}

function toggleDag(dag) {

    openDagen[dag] =
        !openDagen[dag];

    updateDashboard();
}

function toggleMenu() {

    const menu =
        document.getElementById("fabMenu");

    const knop =
        document.getElementById("fab");

    menu.classList.toggle("open");
    const blurOverlay = document.getElementById("fabBlurOverlay");

if (blurOverlay) {
    blurOverlay.classList.toggle(
        "open",
        menu.classList.contains("open")
    );
}
    
    document
        .querySelectorAll(".fab-label")
        .forEach(label =>
            label.classList.toggle("show")
        );

    knop.textContent =
        menu.classList.contains("open")
            ? "✕"
            : "+";

    if (!menu.classList.contains("open")) {

    document
        .getElementById("fabSubMenu")
        .classList.remove("open");

    }

}

function sluitFabMenu() {
    document.getElementById("fabMenu").classList.remove("open");
    document.getElementById("fabSubMenu").classList.remove("open");

    // Beide overlays sluiten
    document.getElementById("fabBlurOverlay").classList.remove("open");
    document.getElementById("overlay").classList.remove("open");

    document.querySelectorAll(".fab-label").forEach(label => {
        label.classList.remove("show");
    });

    document.getElementById("fab").textContent = "+";
}

function openSubMenu(type) {

    const popup = document.getElementById("fabSubMenu");
    const overlay = document.getElementById("overlay");
    document.getElementById("fabBlurOverlay")
    ?.classList.remove("open");
    // 1. LES TOEVOEGEN
  
if (type === "les") {
    popup.innerHTML = `
        <div class="popup-title">Les toevoegen</div>

        <div class="les-type-grid">
          ${categorieen.filter(categorie =>
    categorie.actief && categorie.categorie_type === "les"
).map(categorie => `
    <button
        type="button"
        class="les-type-knop"
        data-categorie-id="${categorie.id}"
        onclick="selecteerPopupCategorie(${categorie.id})">

        <i data-lucide="tag"></i>

        <span>${esc(categorie.naam)}</span>

        <small>${euro(categorie.tarief)}</small>
    </button>
`).join("")}
                </div>

        <input type="hidden" id="popupType" value="prive">

                <div class="popup-title">Uitval registreren</div>

        <div class="les-type-grid">
            ${categorieen.filter(categorie =>
                categorie.actief &&
                categorie.categorie_type === "uitval" &&
                categorie.naam.trim().toLowerCase() !== "vakantie"
            ).map(categorie => `
                <button
                    type="button"
                    class="les-type-knop"
                    data-uitval-categorie-id="${categorie.id}"
                    onclick="selecteerPopupUitvalCategorie(${categorie.id})">

                    <i data-lucide="calendar-x"></i>

                    <span>${esc(categorie.naam)}</span>
                </button>
            `).join("")}
        </div>

       <div class="les-datum-tijd-rij">
    <div class="les-datum-tijd-veld">
        <label for="popupDatum">Datum</label>
        <input type="date" id="popupDatum"
            value="${geselecteerdeKalenderDatum}">
    </div>

    <div class="les-datum-tijd-veld">
        <label for="popupTijd">Tijd</label>
        <input type="time" id="popupTijd"
            value="${huidigeTijd()}">
    </div>
</div>

        <div id="popupVastMomentContainer">
            <label>
                <input type="checkbox" id="popupVastMoment" checked>
                Dit is een vast wekelijks lesmoment
            </label>
        </div>

        <div id="popupTariefContainer">

           <div class="afwijkend-tarief-rij">
    <button type="button"
        class="afwijkend-tarief-knop"
        onclick="toggleAfwijkendTarief()">
        <i data-lucide="pencil"></i>
        Afwijkend tarief
    </button>

    <span id="afwijkendTariefBedrag"></span>
</div>

            <div id="afwijkendTariefContainer" style="display:none;">
                <label>Nieuw tarief (€)</label>
                <input type="number" id="popupAfwijkendTarief"
                    min="0" step="0.01"
                    placeholder="Bijvoorbeeld 35,00"
                    oninput="updateAfwijkendPreview()">
            </div>
        </div>

<div id="popupUitvalNotitieContainer" style="display:none;">
    <label for="popupUitvalNotitie">Opmerking (optioneel)</label>
    <textarea
        id="popupUitvalNotitie"
        placeholder="Eventuele toelichting..."
        rows="2"></textarea>
</div>

        <button class="registreren-button actie-toevoegen-button"
            onclick="registreerPopupLes()">
            <i data-lucide="plus"></i>
            Les toevoegen
        </button>

        <button class="popup-close" onclick="closePopup()">
            Sluiten
        </button>
    `;

       const eersteLesCategorie = categorieen.find(categorie =>
    categorie.actief && categorie.categorie_type === "les"
);

if (eersteLesCategorie) {
    selecteerPopupCategorie(eersteLesCategorie.id);
}
    if (typeof lucide !== "undefined") {
        lucide.createIcons();
    }
}

// 3. LESBLOK
else if (type === "blok") {

    const lesCategorieen = categorieen.filter(categorie =>
    categorie.actief &&
    categorie.categorie_type === "les" &&
    categorie.toon_in_lesblok !== false
);

    const uitvalCategorieen = categorieen.filter(categorie =>
    categorie.actief &&
    categorie.categorie_type === "uitval" &&
    categorie.toon_in_lesblok !== false
);
    popup.innerHTML = `
        <div class="popup-title">Lesblok registreren</div>

        <div class="popup-title">Lescategorieën</div>

        <div class="les-type-grid">
            ${lesCategorieen.map(categorie => `
                <button
                    type="button"
                    class="blok-type-knop les-type-knop"
                    data-blok-categorie-id="${categorie.id}"
                    onclick="selecteerPopupBlokCategorie(${categorie.id})">

                    <i data-lucide="tag"></i>
                    <span>${esc(categorie.naam)}</span>
                    <small>${euro(categorie.tarief)}</small>
                </button>
            `).join("")}
        </div>

        <div class="popup-title">Uitvalcategorieën</div>

        <div class="les-type-grid">
            ${uitvalCategorieen.map(categorie => `
                <button
                    type="button"
                    class="blok-type-knop les-type-knop"
                    data-blok-categorie-id="${categorie.id}"
                    onclick="selecteerPopupBlokCategorie(${categorie.id})">

                    <i data-lucide="calendar-x"></i>
                    <span>${esc(categorie.naam)}</span>
                </button>
            `).join("")}
        </div>

        <input type="hidden" id="popupBlokType" value="">
        <input type="hidden" id="popupBlokCategorieId" value="">

        <div class="les-datum-tijd-rij">

            <div class="les-datum-tijd-veld">
                <label for="popupBlokStartDatum">Startdatum</label>
                <input type="date"
                    id="popupBlokStartDatum"
                    value="${geselecteerdeKalenderDatum}">
            </div>

            <div class="les-datum-tijd-veld">
                <label for="popupBlokEindDatum">Einddatum</label>
                <input type="date"
                    id="popupBlokEindDatum"
                    value="${geselecteerdeKalenderDatum}">
            </div>

        </div>

        <div id="popupTijdBlok">

            <div class="les-datum-tijd-rij">

                <div class="les-datum-tijd-veld">
                    <label for="popupBlokStart">Starttijd</label>
                    <input type="time"
                        id="popupBlokStart"
                        value="09:00">
                </div>

                <div class="les-datum-tijd-veld">
                    <label for="popupBlokEinde">Eindtijd</label>
                    <input type="time"
                        id="popupBlokEinde"
                        value="17:00">
                </div>

            </div>

            <div class="interval-instelling">

                <div class="interval-kop">
                    <label for="popupBlokInterval">
                        Interval tussen registraties
                    </label>

                    <span id="popupBlokIntervalWaarde">60 min</span>
                </div>

                <input
                    type="range"
                    id="popupBlokInterval"
                    min="5"
                    max="180"
                    step="5"
                    value="60"
                    oninput="updatePopupBlokInterval(this.value)"
                >

            </div>

        </div>

        <button type="button"
            class="registreren-button actie-toevoegen-button"
            onclick="registreerPopupBlok()">

            <i data-lucide="plus"></i>
            Blok registreren
        </button>

        <button type="button" class="popup-close"
            onclick="closePopup()">
            Sluiten
        </button>
    `;

    if (typeof lucide !== "undefined") {
        lucide.createIcons();
    }
}


// 4. ACTIVITEIT TOEVOEGEN
else if (type === "activiteit") {

    popup.innerHTML = `
        <div class="popup-title">📌 Activiteit toevoegen</div>

        <label>Omschrijving</label>
        <input
            type="text"
            id="activiteitOmschrijving"
            placeholder="Bijvoorbeeld: racket bespannen">

        <label>Datum</label>
<input
    type="date"
    id="activiteitDatum"
    value="${geselecteerdeKalenderDatum}">

        <label>Starttijd</label>
        <input
            type="time"
            id="activiteitStarttijd"
            value="${huidigeTijd()}">

        <label>Eindtijd (optioneel)</label>
        <input
            type="time"
            id="activiteitEindtijd">

      <button class="registreren-button actie-toevoegen-button"
    onclick="registreerActiviteit()">
    📌 Activiteit opslaan
</button>

        <button class="popup-close" onclick="closePopup()">
            Sluiten
        </button>
    `;
}

overlay.classList.add("open");
popup.classList.add("open");

}

async function slaSeizoenWekenOp() {

    const invoer = document.getElementById("seizoenWeken");
    const nieuwAantal = Number(invoer.value);

    if (!Number.isInteger(nieuwAantal) || nieuwAantal < 1) {
        toonMelding("Vul een geldig aantal lesweken in.");
        invoer.value = actiefSeizoen?.seizoen_weken || seizoenWeken;
        return;
    }

    if (!actiefSeizoen) {
        toonMelding("Er is geen actief seizoen om aan te passen.");
        invoer.value = seizoenWeken;
        return;
    }

    if (!navigator.onLine) {
        toonMelding("Geen internetverbinding. De lesweken konden niet worden opgeslagen.");
        invoer.value = actiefSeizoen.seizoen_weken;
        return;
    }

    const { error } = await supabaseClient
        .from("Seizoenen")
        .update({
            seizoen_weken: nieuwAantal
        })
        .eq("id", actiefSeizoen.id);

    if (error) {
        console.error("Seizoenweken opslaan mislukt:", error);
        toonMelding("Opslaan van lesweken mislukt.");
        invoer.value = actiefSeizoen.seizoen_weken;
        return;
    }

    actiefSeizoen.seizoen_weken = nieuwAantal;
    seizoenWeken = nieuwAantal;

    toonHuidigSeizoen();
    updateDashboard();

    toonMelding("Aantal lesweken opgeslagen.");
}

function startNieuwSeizoen() {

    const overlay = document.createElement("div");
    overlay.id = "nieuwSeizoenOverlay";

    overlay.innerHTML = `
        <div class="nieuw-seizoen-popup">

            <h2>Nieuw seizoen starten</h2>
            <p>Vul de gegevens van het nieuwe seizoen in.</p>

            <label>Naam seizoen</label>
            <input
                type="text"
                id="nieuwSeizoenNaam"
                placeholder="Bijvoorbeeld Zomerseizoen 2027"
            >

            <label>Startdatum</label>
            <input type="date" id="nieuwSeizoenStart">

            <div style="margin: 14px 0;">
                <label style="display:flex; align-items:center; gap:10px;">
                   <input
    type="checkbox"
    id="seizoenOnbepaaldeTijd"
    onchange="toggleOnbepaaldeTijd()"
>
                    Seizoen voor onbepaalde tijd
                </label>
            </div>

            <div id="seizoenEinddatumContainer">
                <label>Einddatum</label>
                <input type="date" id="nieuwSeizoenEinde">
            </div>

            <div class="info-seizoen">
                Het seizoen wordt niet automatisch afgesloten op de einddatum.
                Het blijft actief totdat een nieuw seizoen ingaat.
            </div>

            <label>Aantal lesweken</label>
            <input
                type="number"
                id="nieuwSeizoenWeken"
                min="1"
                value="16"
            >

            <div class="nieuw-seizoen-acties">
                <button onclick="sluitNieuwSeizoenPopup()">
                    Annuleren
                </button>

                <button onclick="controleerNieuwSeizoen()">
                    Verder
                </button>
            </div>

        </div>
    `;

    document.body.appendChild(overlay);
}

function toggleOnbepaaldeTijd() {

    const checkbox = document.getElementById(
        "seizoenOnbepaaldeTijd"
    );

    const container = document.getElementById(
        "seizoenEinddatumContainer"
    );

    const einddatum = document.getElementById(
        "nieuwSeizoenEinde"
    );

    if (!checkbox || !container || !einddatum) return;

    if (checkbox.checked) {
        container.style.display = "none";
        einddatum.value = "";
    } else {
        container.style.display = "block";
    }
}

function sluitNieuwSeizoenPopup() {
    document.getElementById("nieuwSeizoenOverlay")?.remove();
}

function controleerNieuwSeizoen() {

    const naam = document.getElementById("nieuwSeizoenNaam").value.trim();
    const start = document.getElementById("nieuwSeizoenStart").value;
    const onbepaaldeTijd = document.getElementById("seizoenOnbepaaldeTijd").checked;
    const einde = onbepaaldeTijd
        ? null
        : document.getElementById("nieuwSeizoenEinde").value;

    const weken = Number(document.getElementById("nieuwSeizoenWeken").value);

    if (!naam || !start || !weken) {
        toonMelding("Vul de naam, startdatum en lesweken in.");
        return;
    }

    if (!onbepaaldeTijd && !einde) {
        toonMelding("Vul een einddatum in of kies onbepaalde tijd.");
        return;
    }

    if (einde && start >= einde) {
        toonMelding("De einddatum moet na de startdatum liggen.");
        return;
    }

    if (!Number.isInteger(weken) || weken < 1) {
        toonMelding("Vul een geldig aantal lesweken in.");
        return;
    }

    const startWeergave = new Date(start + "T12:00:00")
        .toLocaleDateString("nl-NL");

    const eindeWeergave = onbepaaldeTijd
        ? "Onbepaalde tijd"
        : new Date(einde + "T12:00:00")
            .toLocaleDateString("nl-NL");

    const bevestiging = document.createElement("div");
    bevestiging.id = "bevestigNieuwSeizoenOverlay";

    bevestiging.innerHTML = `
        <div class="nieuw-seizoen-popup">

            <h2>Controleer je nieuwe seizoen</h2>

            <p>Controleer onderstaande gegevens voordat je verdergaat.</p>

            <div class="nieuw-seizoen-overzicht">
                <p><strong>Naam</strong><br>${esc(naam)}</p>
                <p><strong>Startdatum</strong><br>${startWeergave}</p>
                <p><strong>Einddatum</strong><br>${eindeWeergave}</p>
                <p><strong>Lesweken</strong><br>${weken}</p>
            </div>

            <div class="nieuw-seizoen-acties">
                <button onclick="terugNaarNieuwSeizoen()">
                    Terug
                </button>

                <button onclick="slaNieuwSeizoenOp()">
                    Bevestigen
                </button>
            </div>

        </div>
    `;

    document.body.appendChild(bevestiging);

    document.getElementById("nieuwSeizoenOverlay").style.display = "none";
}

function terugNaarNieuwSeizoen() {
    document.getElementById("bevestigNieuwSeizoenOverlay")?.remove();

    document.getElementById("nieuwSeizoenOverlay").style.display = "flex";
}

async function slaNieuwSeizoenOp() {

    const naam = document.getElementById("nieuwSeizoenNaam").value.trim();
    const start = document.getElementById("nieuwSeizoenStart").value;

    const onbepaaldeTijd = document.getElementById(
        "seizoenOnbepaaldeTijd"
    ).checked;

    const einde = onbepaaldeTijd
        ? null
        : document.getElementById("nieuwSeizoenEinde").value;

    const weken = Number(document.getElementById("nieuwSeizoenWeken").value);

    if (!naam || !start || !weken) {
        toonMelding("Vul de naam, startdatum en lesweken in.");
        return;
    }

    if (!onbepaaldeTijd && !einde) {
        toonMelding("Vul een einddatum in of kies onbepaalde tijd.");
        return;
    }

    if (einde && start >= einde) {
        toonMelding("De einddatum moet na de startdatum liggen.");
        return;
    }

    if (!Number.isInteger(weken) || weken < 1) {
        toonMelding("Vul een geldig aantal lesweken in.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. Het nieuwe seizoen kon niet worden opgeslagen.");
    return;
    }

    const knop = document.querySelector(
        "#bevestigNieuwSeizoenOverlay button:last-child"
    );

    if (knop) {
        knop.disabled = true;
        knop.textContent = "Bezig met opslaan...";
    }

    try {

        const { data, error } = await supabaseClient.rpc(
            "start_nieuw_seizoen",
            {
                p_naam: naam,
                p_startdatum: start,
                p_einddatum: einde,
                p_seizoen_weken: weken
            }
        );

        if (error) {
            console.error("Nieuw seizoen opslaan mislukt:", error);
            toonMelding(error.message || "Nieuw seizoen opslaan mislukt.");

            if (knop) {
                knop.disabled = false;
                knop.textContent = "Bevestigen";
            }

            return;
        }

        document.getElementById("bevestigNieuwSeizoenOverlay")?.remove();
        document.getElementById("nieuwSeizoenOverlay")?.remove();

        await laadActiefSeizoenUitSupabase();
        await laadEerdereSeizoenen();

        const onboarding = document.getElementById("seizoenOnboarding");

        if (onboarding) {
            onboarding.style.display = "none";
        }

        updateDashboard();

        toonMelding(
            onbepaaldeTijd
                ? "Nieuw seizoen voor onbepaalde tijd aangemaakt!"
                : "Nieuw seizoen succesvol gestart!"
        );

        console.log("Nieuw seizoen opgeslagen:", data);

    } catch (error) {

        console.error("Onverwachte fout:", error);

        toonMelding("Er is iets misgegaan bij het starten van het seizoen.");

        if (knop) {
            knop.disabled = false;
            knop.textContent = "Bevestigen";
        }
    }
}

function wisselSeizoenTab(tab) {

    const voortgang = document.getElementById("seizoenTabVoortgang");
    const beheer = document.getElementById("seizoenTabBeheer");
    const knoppen = document.querySelectorAll(".seizoen-tab");

    if (!voortgang || !beheer) {
        console.error("Seizoenstabbladen niet gevonden.");
        return;
    }

    // Eerst alle tabbladen en knoppen uitschakelen
    voortgang.classList.remove("actief");
    beheer.classList.remove("actief");

    knoppen.forEach(knop => {
        knop.classList.remove("actief");
    });

    // Het gekozen tabblad activeren
    if (tab === "voortgang") {
        voortgang.classList.add("actief");
        knoppen[0].classList.add("actief");
    }

    if (tab === "beheer") {
        beheer.classList.add("actief");
        knoppen[1].classList.add("actief");
    }

}

function updateSeizoensTotaal(seizoen = actiefSeizoen) {

    if (!seizoen) {
        console.error("Geen actief seizoen beschikbaar.");
        return;
    }

   const seizoenLessen = lessen.filter(les =>
    Number(les.seizoen_id) === Number(seizoen.id) &&
    les.telt_mee_seizoen === true
);

    const dagNamen = {
        sunday: "zondag",
        monday: "maandag",
        tuesday: "dinsdag",
        wednesday: "woensdag",
        thursday: "donderdag",
        friday: "vrijdag",
        saturday: "zaterdag"
    };

    // Alleen vaste lesmomenten die nog zichtbaar zijn
const vasteMomenten = new Set();

seizoenLessen.forEach(les => {

    if (
        les.vast_moment !== true ||
        !les.datum ||
        !les.tijdstip
    ) return;

    const datum = new Date(les.datum + "T12:00:00");

    if (Number.isNaN(datum.getTime())) return;

    const dagen = [
        "zondag",
        "maandag",
        "dinsdag",
        "woensdag",
        "donderdag",
        "vrijdag",
        "zaterdag"
    ];

    const dag = dagen[datum.getDay()];

    vasteMomenten.add(`${dag}|${les.tijdstip}`);
});

    const aantalRoostermomenten = vasteMomenten.size;

    const aantalWeken =
    Number(seizoen.seizoen_weken) || 0;

    const seizoenDoel =
        aantalRoostermomenten * aantalWeken;

    const totaal = seizoenLessen.filter(les => {

        if (!les.datum || !les.tijdstip) return false;

        const datum = new Date(les.datum + "T12:00:00");

        const dagen = [
            "zondag",
            "maandag",
            "dinsdag",
            "woensdag",
            "donderdag",
            "vrijdag",
            "zaterdag"
        ];

        const dag = dagen[datum.getDay()];

        return vasteMomenten.has(`${dag}|${les.tijdstip}`);

    }).length;

    const percentage = seizoenDoel > 0
        ? Math.round((totaal / seizoenDoel) * 100)
        : 0;

    const resterend = Math.max(0, seizoenDoel - totaal);

    // KPI-kaarten bijwerken
const kpiGerealiseerd =
    document.getElementById("seizoenKpiGerealiseerd");

const kpiResterend =
    document.getElementById("seizoenKpiResterend");

const kpiPercentage =
    document.getElementById("seizoenKpiPercentage");

if (kpiGerealiseerd) {
    kpiGerealiseerd.textContent = totaal;
}

if (kpiResterend) {
    kpiResterend.textContent = resterend;
}

if (kpiPercentage) {
    kpiPercentage.textContent = `${percentage}%`;
}

    // Dashboard voortgangskaart bijwerken
const dashboardVoortgang =
    document.getElementById("dashboardSeizoenVoortgang");

const dashboardPercentage =
    document.getElementById("dashboardSeizoenPercentage");

const dashboardBalk =
    document.getElementById("dashboardSeizoenBalk");

if (dashboardVoortgang) {
    dashboardVoortgang.textContent =
        `${totaal} / ${seizoenDoel}`;
}

if (dashboardPercentage) {
    dashboardPercentage.textContent =
        `${percentage}%`;
}

if (dashboardBalk) {
    dashboardBalk.style.width =
        `${Math.min(100, percentage)}%`;
}

    document.getElementById("seizoenTotaalAantal").textContent = totaal;

    document.getElementById("seizoenTotaalDoel").textContent =
        `van ${seizoenDoel} lessen`;

    document.getElementById("seizoenTotaalBalk").style.width =
        `${Math.min(100, percentage)}%`;

    document.getElementById("seizoenTotaalPercentage").textContent =
        `${percentage}% voltooid`;

    document.getElementById("seizoenTotaalResterend").textContent =
        seizoenDoel === 0
            ? "Nog geen vast lesrooster bekend"
            : resterend === 0
            ? "Seizoendoel behaald!"
            : `${resterend} lessen resterend`;
}

function selecteerPopupBlokCategorie(categorieId) {

    const categorie = categorieen.find(
        item => Number(item.id) === Number(categorieId)
    );

    if (!categorie || !categorie.actief) {
        console.error("Categorie niet gevonden of niet actief:", categorieId);
        return;
    }

    const typeVeld = document.getElementById("popupBlokType");
    const categorieVeld = document.getElementById("popupBlokCategorieId");

    if (!typeVeld || !categorieVeld) return;

    typeVeld.value = categorie.categorie_type;
    categorieVeld.value = categorie.id;

    document.querySelectorAll(".blok-type-knop").forEach(knop => {
        knop.classList.remove("actief");
    });

    const knop = document.querySelector(
        `.blok-type-knop[data-blok-categorie-id="${categorieId}"]`
    );

    if (knop) {
        knop.classList.add("actief");
    }

    const isVakantie =
        categorie.categorie_type === "uitval" &&
        categorie.naam.trim().toLowerCase() === "vakantie";

    document.getElementById("popupTijdBlok").style.display =
        isVakantie ? "none" : "block";
}

// Lesblok registreren vanuit popup
async function registreerPopupBlok() {

    if (blokRegistratieBezig) return;

    blokRegistratieBezig = true;

    try {

        const startDatum =
            document.getElementById("popupBlokStartDatum").value;

        const eindDatum =
            document.getElementById("popupBlokEindDatum").value;

        const categorieId =
            document.getElementById("popupBlokCategorieId").value;

        const categorie = categorieen.find(
            item => Number(item.id) === Number(categorieId)
        );

        if (!categorie || !categorie.actief) {
            toonMelding("Selecteer een geldige categorie.");
            return;
        }

        if (!startDatum || !eindDatum || startDatum > eindDatum) {
            toonMelding("⚠️ Controleer de start- en einddatum");
            return;
        }

        const isVakantie =
            categorie.categorie_type === "uitval" &&
            categorie.naam.trim().toLowerCase() === "vakantie";

        if (!isVakantie) {

            const start =
                document.getElementById("popupBlokStart").value;

            const einde =
                document.getElementById("popupBlokEinde").value;

            const interval = Number(
                document.getElementById("popupBlokInterval").value
            );

            if (!start || !einde || start >= einde || interval <= 0) {
                toonMelding("⚠️ Controleer tijden en interval");
                return;
            }
        }

        // Waarden doorgeven aan de bestaande registratie
        document.getElementById("blokType").value =
            categorie.categorie_type;

        document.getElementById("blokStartDatum").value =
            startDatum;

        document.getElementById("blokEindDatum").value =
            eindDatum;

        if (!isVakantie) {

            document.getElementById("blokStart").value =
                document.getElementById("popupBlokStart").value;

            document.getElementById("blokEinde").value =
                document.getElementById("popupBlokEinde").value;

            document.getElementById("blokInterval").value =
                document.getElementById("popupBlokInterval").value;
        }

        const gelukt = await registreerBlok(categorie.id);

        if (gelukt) {
            closePopup();
        }

    } finally {

        blokRegistratieBezig = false;
    }
}

function toggleDatum(datum) {

    openDatums[datum] =
        !openDatums[datum];

    updateDashboard();

}

function toggleSeizoensDag(dag) {

    openSeizoensDagen[dag] =
        !openSeizoensDagen[dag];

    updateDashboard();
}

async function registreerBlok(categorieId) {

    const categorie = categorieen.find(
        item => Number(item.id) === Number(categorieId)
    );

    if (!categorie || !categorie.actief) {
        toonMelding("Ongeldige of inactieve categorie.");
        return false;
    }

    const startDatum =
        document.getElementById("blokStartDatum").value;

    const eindDatum =
        document.getElementById("blokEindDatum").value;

    const start =
        document.getElementById("blokStart").value;

    const einde =
        document.getElementById("blokEinde").value;

    const interval =
        Number(document.getElementById("blokInterval").value);

    const isVakantie =
        categorie.categorie_type === "uitval" &&
        categorie.naam.trim().toLowerCase() === "vakantie";

    const isLes =
        categorie.categorie_type === "les";

    // Bestaande type-indeling behouden
    const naam = categorie.naam.trim().toLowerCase();

    const type = isVakantie
        ? "vakantie"
        : isLes
        ? naam === "privéles"
            ? "prive"
            : naam === "groepsles"
            ? "groep"
            : "categorie"
        : "uitval";

    if (!startDatum || !eindDatum || startDatum > eindDatum) {
        toonMelding("Vul geldige start- en einddatums in.");
        return false;
    }

    if (!isVakantie) {

        if (
            !start ||
            !einde ||
            !Number.isFinite(interval) ||
            interval <= 0
        ) {
            toonMelding("Vul geldige tijden en een positief interval in.");
            return false;
        }

        if (start >= einde) {
            toonMelding("De eindtijd moet na de starttijd liggen.");
            return false;
        }
    }

    try {

        const { data: { user }, error: userError } =
            await supabaseClient.auth.getUser();

        if (userError || !user) {
            toonMelding("Je moet ingelogd zijn.");
            return false;
        }

        if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. Het lesblok kon niet worden geregistreerd.");
    return false;
}
        
        const { data: seizoenen, error: seizoenError } =
            await supabaseClient
                .from("Seizoenen")
                .select("id, naam, startdatum, einddatum, status, btw_percentage")
                .eq("user_id", user.id)
                .in("status", ["actief", "gepland", "afgesloten"]);

        if (seizoenError) {
            console.error("Seizoenen ophalen mislukt:", seizoenError);
            toonMelding("Seizoenen ophalen mislukt.");
            return false;
        }

        const rijen = [];
        const betrokkenSeizoenen = new Map();

        let dag = new Date(startDatum + "T12:00:00");
        const laatsteDag = new Date(eindDatum + "T12:00:00");

        while (dag <= laatsteDag) {

            const datumString =
                dag.getFullYear() + "-" +
                String(dag.getMonth() + 1).padStart(2, "0") + "-" +
                String(dag.getDate()).padStart(2, "0");

            const passendeSeizoenen = (seizoenen || [])
                .filter(seizoen =>
                    seizoen.startdatum <= datumString &&
                    (!seizoen.einddatum || seizoen.einddatum >= datumString)
                )
                .sort((a, b) =>
                    b.startdatum.localeCompare(a.startdatum)
                );

            const gekozenSeizoen =
                passendeSeizoenen[0] || actiefSeizoen;

            if (!gekozenSeizoen?.id) {
                toonMelding(
                    `Geen passend seizoen gevonden voor ${datumString}. Er is niets opgeslagen.`
                );
                return false;
            }

            betrokkenSeizoenen.set(
                Number(gekozenSeizoen.id),
                gekozenSeizoen
            );

            const voegRijToe = tijdstip => {

                rijen.push({
                    datum: datumString,
                    tijdstip: tijdstip,
                    type: type,
                    categorie_id: categorie.id,
                    categorie_naam: categorie.naam,
                    tarief: isLes ? Number(categorie.tarief) : 0,
                    vast_moment: isLes,
                    telt_mee_seizoen: isLes && categorie.telt_mee_seizoen === true,
                    user_id: user.id,
                    seizoen_id: gekozenSeizoen.id,
                    btw_percentage: isLes
                        ? Number(categorie.btw_percentage)
                        : 0
                });
            };

            if (isVakantie) {

                voegRijToe("Vakantie");

            } else {

                let huidige =
                    new Date(`${datumString}T${start}:00`);

                const eind =
                    new Date(`${datumString}T${einde}:00`);

                while (huidige < eind) {

                    const tijdstip =
                        String(huidige.getHours()).padStart(2, "0") +
                        ":" +
                        String(huidige.getMinutes()).padStart(2, "0");

                    voegRijToe(tijdstip);

                    huidige.setMinutes(
                        huidige.getMinutes() + interval
                    );
                }
            }

            dag.setDate(dag.getDate() + 1);
        }

        if (rijen.length === 0) {
            toonMelding("Geen registraties gevonden.");
            return false;
        }

        const afgeslotenSeizoenen = [
            ...betrokkenSeizoenen.values()
        ].filter(seizoen => seizoen.status === "afgesloten");

        if (afgeslotenSeizoenen.length > 0) {

            const namen = afgeslotenSeizoenen
                .map(seizoen => seizoen.naam)
                .join(", ");

            const bevestiging = confirm(
                `De volgende seizoenen zijn afgesloten:\n\n${namen}\n\nWil je toch de registraties toevoegen?`
            );

            if (!bevestiging) {
                return false;
            }
        }

        // Laadscherm tonen voordat de registraties worden opgeslagen
const laadOverlay = document.getElementById("lesblokLaadOverlay");

if (laadOverlay) {
    laadOverlay.classList.add("zichtbaar");
}

const { data: opgeslagen, error: insertError } =
    await supabaseClient
        .from("Lessen")
        .insert(rijen)
        .select();

        if (insertError) {
    console.error("Lesblok opslaan mislukt:", insertError);

    if (laadOverlay) {
        laadOverlay.classList.remove("zichtbaar");
    }

    toonMelding("Opslaan van het lesblok mislukt.");
    return false;
}

        lessen.push(...opgeslagen);

        opslaan();
        updateDashboard();

        const roosterSeizoenen = new Set(
            opgeslagen
                .filter(les =>
    les.vast_moment === true &&
    les.telt_mee_seizoen === true
)
                .map(les => Number(les.seizoen_id))
        );

        let roosterFout = false;

        for (const seizoenId of roosterSeizoenen) {

            const roosterOpgeslagen =
                await slaRoosterSeizoenOp(seizoenId);

            if (!roosterOpgeslagen) {
                roosterFout = true;
                console.error(
                    "Rooster bijwerken mislukt voor seizoen:",
                    seizoenId
                );
            }
        }

       // Laadscherm verbergen nadat alle verwerking klaar is
if (laadOverlay) {
    laadOverlay.classList.remove("zichtbaar");
}

if (roosterFout) {
    toonMelding(
        `${opgeslagen.length} registraties opgeslagen. Een of meer roosters konden niet worden bijgewerkt.`
    );
} else {
    toonMelding(
        `${opgeslagen.length} ${isVakantie ? "dagen" : "registraties"} toegevoegd`
    );
}

return true;

   } catch (error) {

    const laadOverlay = document.getElementById("lesblokLaadOverlay");

    if (laadOverlay) {
        laadOverlay.classList.remove("zichtbaar");
    }

    console.error("Onverwachte fout bij lesblok:", error);
    toonMelding("Er is iets misgegaan bij het registreren.");
    return false;
}
}

// =========================
// Reset vandaag
// =========================

async function resetAlleLessen() {

    const bevestiging = confirm(
        "Weet je zeker dat je ALLE registraties wilt verwijderen?"
    );

    if (!bevestiging) {
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De registraties konden niet worden verwijderd.");
    return;
    }

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        console.error("Gebruiker niet ingelogd:", userError);
        toonMelding("Je moet ingelogd zijn.");
        return;
    }

    const { error } = await supabaseClient
        .from("Lessen")
        .delete()
        .eq("user_id", user.id);

    if (error) {
        console.error("Alle registraties verwijderen mislukt:", error);
        toonMelding("Verwijderen van lessen mislukt.");
        return;
    }

    lessen = [];

    opslaan();
    updateDashboard();

    toonMelding("Alle registraties zijn verwijderd.");
}

// =========================
// KALENDERFUNCTIES
// =========================

const kalenderMaanden = [
    "Januari", "Februari", "Maart", "April",
    "Mei", "Juni", "Juli", "Augustus",
    "September", "Oktober", "November", "December"
];

function datumNaarString(datum) {
    const jaar = datum.getFullYear();
    const maand = String(datum.getMonth() + 1).padStart(2, "0");
    const dag = String(datum.getDate()).padStart(2, "0");

    return `${jaar}-${maand}-${dag}`;
}

function stringNaarDatum(datumString) {
    const [jaar, maand, dag] = datumString.split("-").map(Number);
    return new Date(jaar, maand - 1, dag);
}

function veranderKalenderMaand(richting) {
    const nieuweDatum = new Date(
        kalenderJaar,
        kalenderMaand + richting,
        1
    );

    kalenderJaar = nieuweDatum.getFullYear();
    kalenderMaand = nieuweDatum.getMonth();

    geselecteerdeKalenderDatum = datumNaarString(nieuweDatum);

    tekenKalender();
}

function veranderKalenderWeek(richting) {
    const datum = stringNaarDatum(geselecteerdeKalenderDatum);

    datum.setDate(datum.getDate() + (richting * 7));

    selecteerKalenderDatum(datumNaarString(datum));
}

let weekDatumPopupMaand = new Date(
    stringNaarDatum(geselecteerdeKalenderDatum).getFullYear(),
    stringNaarDatum(geselecteerdeKalenderDatum).getMonth(),
    1
);

function toggleWeekDatumPopup() {
    const popup = document.getElementById("weekDatumPopup");
    const periodeKnop = document.getElementById("kalenderWeekPeriode");

    if (!popup || !periodeKnop) return;

    const openen = popup.style.display === "none";

    popup.style.display = openen ? "block" : "none";

    if (openen) {
        const datum = stringNaarDatum(geselecteerdeKalenderDatum);

        weekDatumPopupMaand = new Date(
            datum.getFullYear(),
            datum.getMonth(),
            1
        );

        tekenWeekDatumPopup();

        const knopRect = periodeKnop.getBoundingClientRect();
        const popupRect = popup.getBoundingClientRect();

        const marge = 12;

        let links = knopRect.left + (knopRect.width / 2) - (popupRect.width / 2);
        let boven = knopRect.bottom + 8;

        links = Math.max(
            marge,
            Math.min(links, window.innerWidth - popupRect.width - marge)
        );

        if (boven + popupRect.height > window.innerHeight - marge) {
            boven = knopRect.top - popupRect.height - 8;
        }

        popup.style.left = `${links}px`;
        popup.style.top = `${boven}px`;
    }
}

function veranderWeekDatumMaand(richting) {
    weekDatumPopupMaand.setMonth(
        weekDatumPopupMaand.getMonth() + richting
    );

    tekenWeekDatumPopup();
}

function tekenWeekDatumPopup() {
    const grid = document.getElementById("weekDatumGrid");
    const label = document.getElementById("weekDatumMaandLabel");

    if (!grid || !label) return;

    const jaar = weekDatumPopupMaand.getFullYear();
    const maand = weekDatumPopupMaand.getMonth();

    label.textContent = weekDatumPopupMaand.toLocaleDateString(
        "nl-NL",
        { month: "long", year: "numeric" }
    );

    const eersteDag = new Date(jaar, maand, 1);
    const startOffset = (eersteDag.getDay() + 6) % 7;
    const aantalDagen = new Date(jaar, maand + 1, 0).getDate();

    const vandaag = datumNaarString(new Date());

    let html = "";

    for (let i = 0; i < startOffset; i++) {
        html += `<span class="week-datum-leeg"></span>`;
    }

    for (let dag = 1; dag <= aantalDagen; dag++) {
        const datum = datumNaarString(
            new Date(jaar, maand, dag)
        );

        const classes = [
            "week-datum-dag",
            datum === geselecteerdeKalenderDatum ? "geselecteerd" : "",
            datum === vandaag ? "vandaag" : ""
        ].filter(Boolean).join(" ");

        html += `
            <button
                type="button"
                class="${classes}"
                onclick="selecteerWeekPopupDatum('${datum}')">
                ${dag}
            </button>
        `;
    }

    grid.innerHTML = html;
}

function selecteerWeekPopupDatum(datumString) {
    selecteerKalenderDatum(datumString);

    const popup = document.getElementById("weekDatumPopup");

    if (popup) {
        popup.style.display = "none";
    }
}

function kiesKalenderMaand() {
    kalenderMaand = Number(
        document.getElementById("kalenderMaandKeuze").value
    );

    kalenderJaar = Number(
        document.getElementById("kalenderJaarKeuze").value
    );

    geselecteerdeKalenderDatum = datumNaarString(
        new Date(kalenderJaar, kalenderMaand, 1)
    );

    tekenKalender();
}

function selecteerKalenderDatum(datumString) {
    geselecteerdeKalenderDatum = datumString;

    const datum = stringNaarDatum(datumString);

    kalenderJaar = datum.getFullYear();
    kalenderMaand = datum.getMonth();

    tekenKalender();
}


function wisselKalenderWeergave(weergave) {
    kalenderWeergave = weergave;

    const week = document.getElementById("kalenderWeekoverzicht");
    const weekKnop = document.getElementById("weekWeergaveKnop");
    const maandKnop = document.getElementById("maandWeergaveKnop");

    if (!week || !weekKnop || !maandKnop) return;

    weekKnop.classList.toggle("actief", weergave === "week");
    maandKnop.classList.toggle("actief", weergave === "maand");

    tekenKalender();
}

function toggleKalender() {
    kalenderOpen = !kalenderOpen;

    document.getElementById("kalenderInhoud").style.display =
        kalenderOpen ? "block" : "none";

    document.getElementById("kalenderToggle").textContent =
        kalenderOpen ? "▲" : "▼";
}


function tekenKalenderWeekoverzicht() {
    const overzicht = document.getElementById("kalenderWeekoverzicht");
    if (!overzicht) return;

    const geselecteerdeDatum = stringNaarDatum(geselecteerdeKalenderDatum);

    // Bepaal maandag van de geselecteerde week
    const maandag = new Date(geselecteerdeDatum);
    maandag.setDate(maandag.getDate() - ((maandag.getDay() + 6) % 7));

    // Bepaal zondag van de geselecteerde week
const zondag = new Date(maandag);
zondag.setDate(maandag.getDate() + 6);

// Toon de weekperiode
const periodeElement = document.getElementById("kalenderWeekPeriode");

if (periodeElement) {
    const startDag = maandag.getDate();
    const eindDag = zondag.getDate();

    const startMaand = kalenderMaanden[maandag.getMonth()].toLowerCase();
    const eindMaand = kalenderMaanden[zondag.getMonth()].toLowerCase();

    if (maandag.getMonth() === zondag.getMonth() &&
        maandag.getFullYear() === zondag.getFullYear()) {

        periodeElement.textContent =
            `${startDag} – ${eindDag} ${eindMaand} ${zondag.getFullYear()}`;

    } else {
        periodeElement.textContent =
            `${startDag} ${startMaand} – ${eindDag} ${eindMaand} ${zondag.getFullYear()}`;
    }
}
    
    const vandaagString = datumNaarString(new Date());

    overzicht.innerHTML = Array.from({ length: 7 }, (_, index) => {
        const datum = new Date(maandag);
        datum.setDate(maandag.getDate() + index);

        const datumString = datumNaarString(datum);
        const dagLessen = lessen.filter(les => les.datum === datumString);

        const heeftLessen = dagLessen.some(les =>
            ["prive", "groep"].includes(les.type) ||
            (
                les.type === "categorie" &&
                categorieen.some(categorie =>
                    Number(categorie.id) === Number(les.categorie_id) &&
                    categorie.categorie_type === "les"
                )
            )
        );

        const heeftAfwezigheid = dagLessen.some(les =>
            [
                "weersomstandigheden", "vakantie", "afwezig",
                "trainer_afwezig", "uitgevallen", "uitval"
            ].includes(les.type) ||
            (
                les.type === "categorie" &&
                categorieen.some(categorie =>
                    Number(categorie.id) === Number(les.categorie_id) &&
                    categorie.categorie_type === "uitval"
                )
            )
        );

        const heeftActiviteiten = activiteiten.some(
            activiteit => activiteit.datum === datumString
        );

        const classes = [
            "kalender-weekdag",
            datumString === geselecteerdeKalenderDatum ? "geselecteerd" : "",
            datumString === vandaagString ? "vandaag" : ""
        ].filter(Boolean).join(" ");

        const dagNaam = datum.toLocaleDateString("nl-NL", {
            weekday: "short"
        });

        return `
            <button type="button"
                class="${classes}"
                onclick="selecteerKalenderDatum('${datumString}')">
                <span class="weekdag-naam">${dagNaam}</span>
                <span class="weekdag-nummer">${datum.getDate()}</span>
                <span class="kalender-indicatoren">
                    ${heeftLessen ? '<i class="kalender-dot kalender-dot-les"></i>' : ""}
                    ${heeftAfwezigheid ? '<i class="kalender-dot kalender-dot-afwezig"></i>' : ""}
                    ${heeftActiviteiten ? '<i class="kalender-dot kalender-dot-activiteit"></i>' : ""}
                </span>
            </button>
        `;
    }).join("");
}


function tekenKalender() {
    const weekOverzicht = document.getElementById("kalenderWeekoverzicht");
    const maandNavigatie = document.querySelector(".kalender-navigatie");
    const maandWeekdagen = document.querySelector(".kalender-weekdagen");
    const maandGrid = document.getElementById("kalenderGrid");
    const legenda = document.querySelector(".kalender-legenda");

    if (weekOverzicht) {
        weekOverzicht.style.display =
            kalenderWeergave === "week" ? "grid" : "none";
    }

    const weekNavigatie = document.getElementById("kalenderWeekNavigatie");

if (weekNavigatie) {
    weekNavigatie.style.display =
        kalenderWeergave === "week" ? "flex" : "none";
}

    if (maandNavigatie) {
        maandNavigatie.style.display =
            kalenderWeergave === "maand" ? "flex" : "none";
    }

    if (maandWeekdagen) {
        maandWeekdagen.style.display =
            kalenderWeergave === "maand" ? "grid" : "none";
    }

    if (maandGrid) {
        maandGrid.style.display =
            kalenderWeergave === "maand" ? "grid" : "none";
    }

    if (legenda) {
        legenda.style.display = "flex";
    }

    if (kalenderWeergave === "week") {
        tekenKalenderWeekoverzicht();
        tekenKalenderDagoverzicht();
        return;
    }
    const grid = document.getElementById("kalenderGrid");
    const maandKeuze = document.getElementById("kalenderMaandKeuze");
    const jaarKeuze = document.getElementById("kalenderJaarKeuze");

    if (!grid || !maandKeuze || !jaarKeuze) return;

    // Maandkeuze vullen
    maandKeuze.innerHTML = kalenderMaanden.map((maand, index) =>
        `<option value="${index}" ${index === kalenderMaand ? "selected" : ""}>
            ${maand}
        </option>`
    ).join("");

    // Jaren bepalen op basis van huidige datum en opgeslagen lessen
    const lesJaren = lessen
        .map(les => Number(String(les.datum).slice(0, 4)))
        .filter(jaar => Number.isFinite(jaar));

    const huidigJaar = new Date().getFullYear();
    const eersteJaar = Math.min(huidigJaar - 5, ...lesJaren);
    const laatsteJaar = Math.max(huidigJaar + 5, kalenderJaar);

    const jaren = [];
    for (let jaar = eersteJaar; jaar <= laatsteJaar; jaar++) {
        jaren.push(jaar);
    }

    jaarKeuze.innerHTML = jaren.map(jaar =>
        `<option value="${jaar}" ${jaar === kalenderJaar ? "selected" : ""}>
            ${jaar}
        </option>`
    ).join("");

    // Eerste dag en aantal dagen bepalen
    const eersteDag = new Date(kalenderJaar, kalenderMaand, 1);
    const aantalDagen = new Date(kalenderJaar, kalenderMaand + 1, 0).getDate();

    // Maandag is de eerste dag van de week
    const startOffset = (eersteDag.getDay() + 6) % 7;
    const aantalVakjes = Math.ceil((startOffset + aantalDagen) / 7) * 7;

    const vandaagString = datumNaarString(new Date());

    let html = "";

    for (let i = 0; i < aantalVakjes; i++) {
        const dagNummer = i - startOffset + 1;
        const datum = new Date(kalenderJaar, kalenderMaand, dagNummer);
        const datumString = datumNaarString(datum);

        const buitenMaand = datum.getMonth() !== kalenderMaand;
        const dagLessen = lessen.filter(les => les.datum === datumString);

        const heeftLessen = dagLessen.some(les =>
    ["prive", "groep"].includes(les.type) ||
    (
        les.type === "categorie" &&
        categorieen.some(categorie =>
            Number(categorie.id) === Number(les.categorie_id) &&
            categorie.categorie_type === "les"
        )
    )
);

const heeftAfwezigheid = dagLessen.some(les =>
    [
        "weersomstandigheden",
        "vakantie",
        "afwezig",
        "trainer_afwezig",
        "uitgevallen",
        "uitval"
    ].includes(les.type) ||
    (
        les.type === "categorie" &&
        categorieen.some(categorie =>
            Number(categorie.id) === Number(les.categorie_id) &&
            categorie.categorie_type === "uitval"
        )
    )
);
const heeftActiviteiten = activiteiten.some(
    activiteit => activiteit.datum === datumString
);

        const classes = [
            "kalender-dag",
            buitenMaand ? "buiten-maand" : "",
            datumString === vandaagString ? "vandaag" : "",
            datumString === geselecteerdeKalenderDatum ? "geselecteerd" : ""
        ].filter(Boolean).join(" ");

        html += `
            <button type="button"
                class="${classes}"
                onclick="selecteerKalenderDatum('${datumString}')"
                aria-label="${datumString}">
                <span class="kalender-dagnummer">${datum.getDate()}</span>
                <span class="kalender-indicatoren">
    ${heeftLessen ? '<i class="kalender-dot kalender-dot-les"></i>' : ""}
    ${heeftAfwezigheid ? '<i class="kalender-dot kalender-dot-afwezig"></i>' : ""}
    ${heeftActiviteiten ? '<i class="kalender-dot kalender-dot-activiteit"></i>' : ""}
</span>
            </button>
        `;
    }

    grid.innerHTML = html;
    
    tekenKalenderWeekoverzicht();
    tekenKalenderDagoverzicht();
}

// =========================
// KALENDER LES BEWERKEN
// =========================

function toggleKalenderActies(index) {
    openKalenderActies =
        openKalenderActies === index ? null : index;

    tekenKalenderDagoverzicht();
}

document.addEventListener("click", function(event) {

    if (
        openKalenderActies === null &&
        openKalenderActiviteitActies === null
    ) {
        return;
    }

    if (
        event.target.closest(".kalender-acties-toggle") ||
        event.target.closest(".kalender-acties-menu")
    ) {
        return;
    }

    openKalenderActies = null;
    openKalenderActiviteitActies = null;

    tekenKalenderDagoverzicht();
});

function toggleKalenderActiviteitActies(index) {
    openKalenderActiviteitActies =
        openKalenderActiviteitActies === index ? null : index;

    tekenKalenderDagoverzicht();
}

function toggleKalenderBewerken(index) {
    openKalenderBewerkLes =
        openKalenderBewerkLes === index ? null : index;

    tekenKalenderDagoverzicht();
}

function toggleKalenderNotitie(index) {
    openKalenderNotitie =
        openKalenderNotitie === index ? null : index;

    tekenKalenderDagoverzicht();
}

function toggleKalenderBewerkActiviteit(index) {
    openKalenderBewerkActiviteit =
        openKalenderBewerkActiviteit === index ? null : index;

    tekenKalenderDagoverzicht();
}

async function opslaanKalenderActiviteit(index) {
    const activiteit = activiteiten[index];

    if (!activiteit || !activiteit.id) {
        toonMelding("Activiteit niet gevonden.");
        return;
    }

    const gewijzigdeActiviteit = {
        ...activiteit,
        omschrijving: document.getElementById(`kalender-activiteit-omschrijving-${index}`).value.trim(),
        datum: document.getElementById(`kalender-activiteit-datum-${index}`).value,
        starttijd: document.getElementById(`kalender-activiteit-start-${index}`).value,
        eindtijd: document.getElementById(`kalender-activiteit-einde-${index}`).value
    };

    if (!gewijzigdeActiviteit.omschrijving || !gewijzigdeActiviteit.datum || !gewijzigdeActiviteit.starttijd) {
        toonMelding("Vul omschrijving, datum en starttijd in.");
        return;
    }

    if (gewijzigdeActiviteit.eindtijd && gewijzigdeActiviteit.eindtijd <= gewijzigdeActiviteit.starttijd) {
        toonMelding("De eindtijd moet na de starttijd liggen.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De activiteit kon niet worden gewijzigd.");
    return;
}

    const opgeslagen = await updateActiviteitInSupabase(gewijzigdeActiviteit);

    if (!opgeslagen) {
        toonMelding("Activiteit wijzigen mislukt.");
        return;
    }

    activiteiten[index] = gewijzigdeActiviteit;
    openKalenderBewerkActiviteit = null;

    opslaanActiviteiten();
    updateDashboard();

    toonMelding("Activiteit gewijzigd.");
}

function updateKalenderEditTarief(index) {
    const waarde = document.getElementById(
        `kalender-edit-type-${index}`
    ).value;

    const tariefVeld = document.getElementById(
        `kalender-edit-tarief-${index}`
    );

    if (waarde.startsWith("categorie-")) {
        const categorieId = waarde.replace("categorie-", "");

        const categorie = categorieen.find(
            item => Number(item.id) === Number(categorieId)
        );

        tariefVeld.value =
            categorie && categorie.categorie_type === "les"
                ? Number(categorie.tarief) || 0
                : 0;

        return;
    }

    tariefVeld.value = 0;
}


function updateKalenderEditType(index) {
    const waarde = document.getElementById(
        `kalender-edit-type-${index}`
    ).value;

    const checkbox = document.getElementById(
        `kalender-edit-vast-${index}`
    );

    let isLesCategorie = false;

    if (waarde.startsWith("categorie-")) {
        const categorieId = waarde.replace("categorie-", "");

        const categorie = categorieen.find(
            item => Number(item.id) === Number(categorieId)
        );

        isLesCategorie =
            categorie?.categorie_type === "les";
    }

    checkbox.disabled = !isLesCategorie;

    checkbox.checked = isLesCategorie;

    updateKalenderEditTarief(index);
}

async function opslaanKalenderNotitie(index) {
    const les = lessen[index];

    if (!les || !les.id) {
        toonMelding("Les niet gevonden.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De notitie kon niet worden opgeslagen.");
    return;
    }
    
    const notitie = document.getElementById(
        `kalender-notitie-${index}`
    ).value.trim();

    const gewijzigdeLes = {
        ...les,
        notitie: notitie
    };

    const opgeslagen = await updateLesInSupabase(gewijzigdeLes);

    if (!opgeslagen) {
        toonMelding("Notitie opslaan mislukt.");
        return;
    }

    lessen[index].notitie = notitie;

    opslaan();
    openKalenderNotitie = null;

    updateDashboard();

    toonMelding("Notitie opgeslagen.");
}


async function opslaanKalenderLes(index) {
    const les = lessen[index];

    if (!les || !les.id) {
        toonMelding("Les niet gevonden.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De les kon niet worden gewijzigd.");
    return;
    }
    
    const selectie = document.getElementById(
        `kalender-edit-type-${index}`
    ).value;

    const tarief = Number(document.getElementById(
        `kalender-edit-tarief-${index}`
    ).value);

    const checkbox = document.getElementById(
        `kalender-edit-vast-${index}`
    );

    if (!Number.isFinite(tarief) || tarief < 0) {
        toonMelding("Controleer het tarief.");
        return;
    }

    let gewijzigdeLes = {
        ...les
    };

    if (selectie.startsWith("categorie-")) {
        const categorieId = selectie.replace("categorie-", "");

        const categorie = categorieen.find(
    item =>
        Number(item.id) === Number(categorieId) &&
        (
            item.actief ||
            Number(item.id) === Number(les.categorie_id)
        )
);

        if (!categorie) {
            toonMelding("Categorie niet gevonden of niet actief.");
            return;
        }

        const isLesCategorie =
            categorie.categorie_type === "les";

        const naam = categorie.naam.trim().toLowerCase();

        const registratieType = !isLesCategorie
            ? "uitval"
            : naam === "privéles"
            ? "prive"
            : naam === "groepsles"
            ? "groep"
            : "categorie";

        // Btw van de les blijft staan, tenzij de categorie echt wisselt
const blijftGelijk =
    Number(les.categorie_id) === Number(categorie.id) ||
    (les.categorie_id == null && les.type === registratieType);

gewijzigdeLes = {
    ...les,
    type: registratieType,
    categorie_id: categorie.id,
    categorie_naam: categorie.naam,
    tarief: isLesCategorie ? tarief : 0,
    btw_percentage: !isLesCategorie
        ? 0
        : blijftGelijk && les.btw_percentage != null
        ? Number(les.btw_percentage)
        : Number(categorie.btw_percentage),
    telt_mee_seizoen: !isLesCategorie
        ? false
        : blijftGelijk
        ? les.telt_mee_seizoen === true
        : categorie.telt_mee_seizoen === true,
    vast_moment: isLesCategorie && checkbox.checked
};

    } else {
        // Oude registratietypes blijven ondersteund.
        gewijzigdeLes = {
            ...les,
            type: selectie,
            tarief: tarief,
            categorie_id: null,
            categorie_naam: null,
            btw_percentage: null,
            vast_moment: false
        };
    }

    const opgeslagen = await updateLesInSupabase(gewijzigdeLes);

    if (!opgeslagen) {
        toonMelding("Les wijzigen mislukt.");
        return;
    }

    lessen[index] = gewijzigdeLes;

    openKalenderBewerkLes = null;

    opslaan();

    let roosterOpgeslagen = true;

    if (les.seizoen_id) {
        roosterOpgeslagen = await slaRoosterSeizoenOp(
            les.seizoen_id
        );
    }

    updateDashboard();

    if (!roosterOpgeslagen) {
        toonMelding(
            "Les opgeslagen, maar het seizoensrooster kon niet worden bijgewerkt."
        );
        return;
    }

    toonMelding("Registratie bijgewerkt.");
}

function toggleKalenderVandaagBeheer() {
    kalenderVandaagBeheerOpen = !kalenderVandaagBeheerOpen;
    tekenKalenderDagoverzicht();
}

function tekenKalenderDagoverzicht() {
    const overzicht = document.getElementById("kalenderDagoverzicht");

    if (!overzicht) return;

    const datum = stringNaarDatum(geselecteerdeKalenderDatum);

    const datumTekst = datum.toLocaleDateString("nl-NL", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    const dagLessen = lessen
        .map((les, index) => ({ ...les, origineelIndex: index }))
        .filter(les => les.datum === geselecteerdeKalenderDatum);

    const dagActiviteiten = activiteiten
        .map((activiteit, index) => ({
            ...activiteit,
            origineelIndex: index
        }))
        .filter(activiteit => activiteit.datum === geselecteerdeKalenderDatum);

    const typeNamen = {
        prive: "Privéles",
        groep: "Groepsles",
        weersomstandigheden: "Weer",
        vakantie: "Vakantie",
        afwezig: "Afwezig",
        trainer_afwezig: "Trainer afwezig",
        uitgevallen: "Uitgevallen",
        uitval: "Uitval"
    };

    const euroFormatter = new Intl.NumberFormat("nl-NL", {
        style: "currency",
        currency: "EUR"
    });

    let html = `
        <div class="kalender-dag-kop">
            ${datumTekst.charAt(0).toUpperCase() + datumTekst.slice(1)}
        </div>
    `;

  // Dagbeheer voor vandaag tonen of verbergen
 {

    html += `
        <button
            type="button"
            class="kalender-vandaag-beheer-knop"
            onclick="toggleKalenderVandaagBeheer()">
            ${kalenderVandaagBeheerOpen
                ? "Dagbeheer verbergen"
                : "Dagbeheer tonen"}
        </button>
    `;

    if (!kalenderVandaagBeheerOpen) {
        overzicht.innerHTML = html;
        return;
    }
}

    if (dagLessen.length === 0 && dagActiviteiten.length === 0) {
        html += `<div class="kalender-leeg">Geen registraties op deze dag.</div>`;
        overzicht.innerHTML = html;
        return;
    }

    let dagTotaal = 0;

    const dagItems = [
        ...dagLessen.map(les => ({
            soort: "les",
            tijd: les.tijdstip || "",
            data: les,
            index: les.origineelIndex
        })),
        ...dagActiviteiten.map(activiteit => ({
            soort: "activiteit",
            tijd: activiteit.starttijd || "",
            data: activiteit,
            index: activiteit.origineelIndex
        }))
    ].sort((a, b) => a.tijd.localeCompare(b.tijd));

    dagItems.forEach(item => {

        const index = item.index;
        const gegevens = item.data;

        if (item.soort === "les") {

            const les = gegevens;
            const typeNaam = esc(les.categorie_naam || typeNamen[les.type] || les.type || "Registratie");
            const bedrag = Number(les.tarief) || 0;

            if (isBetaaldeLes(les)) {
    dagTotaal += bedrag;
}

            html += `
                <div class="kalender-les-regel ${
                    (
    ["prive", "groep"].includes(les.type) ||
    (
        les.type === "categorie" &&
        categorieen.some(categorie =>
            Number(categorie.id) === Number(les.categorie_id) &&
            categorie.categorie_type === "les"
        )
    )
)
    ? "kalender-les-regel-gegeven"
    : "kalender-les-regel-uitval"
                }">
                    <div class="kalender-les-info">
                        <span class="kalender-les-tijd">${les.tijdstip || ""}</span>
                        ${les.tijdstip === "Vakantie" ? "" : `<span>${typeNaam}</span>`}
                    </div>

                    <span class="kalender-les-bedrag">
                        ${bedrag > 0 ? euroFormatter.format(bedrag) : "—"}
                    </span>

                  <div class="kalender-activiteit-acties">

    <button
        type="button"
        class="kalender-notitie-knop ${gegevens.notitie && gegevens.notitie.trim() !== "" ? "heeft-notitie" : ""}"
        onclick="toggleKalenderNotitie(${index})"
        aria-label="Lesnotitie bekijken of bewerken">
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <path d="M14 2v6h6M8 13h8M8 17h5"/>
        </svg>
    </button>

    <button
        type="button"
        class="kalender-acties-toggle"
        onclick="toggleKalenderActies(${index})"
        aria-label="Meer lesacties">
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m7 10 5 5 5-5"/>
        </svg>
    </button>

    ${openKalenderActies === index ? `
        <div class="kalender-acties-menu">
            <button type="button"
                onclick="toggleKalenderBewerken(${index})">
                Bewerken
            </button>
            <button type="button" class="verwijder"
                onclick="verwijderLesUitKalender(${index})">
                Verwijderen
            </button>
        </div>
    ` : ""}

</div>
         </div>
         </div>
            `;

            if (openKalenderBewerkLes === index) {
                html += `
                    <div class="bewerk-paneel kalender-bewerk-paneel">
                        <label>Type registratie</label>
                    <select id="kalender-edit-type-${index}"
    onchange="updateKalenderEditType(${index})">

    ${categorieen
        .filter(categorie =>
            categorie.actief ||
            Number(categorie.id) === Number(les.categorie_id)
        )
        .map(categorie => `
            <option
                value="categorie-${categorie.id}"
                ${(
                    Number(les.categorie_id) === Number(categorie.id) ||
                    (
                        !les.categorie_id &&
                        les.categorie_naam &&
                        les.categorie_naam.trim().toLowerCase() ===
                            categorie.naam.trim().toLowerCase()
                    ) ||
                    (
                        !les.categorie_id &&
                        les.type === "prive" &&
                        categorie.categorie_type === "les" &&
                        categorie.naam.trim().toLowerCase() === "privéles"
                    ) ||
                    (
                        !les.categorie_id &&
                        les.type === "groep" &&
                        categorie.categorie_type === "les" &&
                        categorie.naam.trim().toLowerCase() === "groepsles"
                    ) ||
                    (
                        !les.categorie_id &&
                        les.type === "vakantie" &&
                        categorie.categorie_type === "uitval" &&
                        categorie.naam.trim().toLowerCase() === "vakantie"
                    )
                ) ? "selected" : ""}
            >
                ${esc(categorie.naam)}
            </option>
        `)
        .join("")}

    ${les.type === "weersomstandigheden" ? `
        <option value="weersomstandigheden" selected>Weer</option>
    ` : ""}

    ${les.type === "afwezig" ? `
        <option value="afwezig" selected>Leerling afwezig</option>
    ` : ""}

    ${les.type === "trainer_afwezig" ? `
        <option value="trainer_afwezig" selected>Trainer afwezig</option>
    ` : ""}

</select>

  <label class="checkbox-label">
    <input
        type="checkbox"
        id="kalender-edit-vast-${index}"
        ${les.vast_moment === true ? "checked" : ""}
        ${(
    ["prive", "groep"].includes(les.type) ||
    categorieen.some(categorie =>
        Number(categorie.id) === Number(les.categorie_id) &&
        categorie.categorie_type === "les"
    )
) ? "" : "disabled"}
    >
    Dit is een vast wekelijks lesmoment
</label>

                        <label>Tarief (€)</label>
                        <input type="number"
                            id="kalender-edit-tarief-${index}"
                            min="0"
                            step="0.01"
                            value="${bedrag}">

    <button type="button"
    class="opslaan-button"
    onclick="opslaanKalenderLes(${index})">
    💾 Wijzigingen opslaan
</button>
                    </div>
                  
                `;
            }

            if (openKalenderNotitie === index) {
                html += `
                    <div class="bewerk-paneel kalender-bewerk-paneel">

                        <label>Lesnotitie</label>

                        <textarea
                            id="kalender-notitie-${index}"
                            rows="3"
                            placeholder="Wat hebben jullie getraind of waarom ging de les niet door?">${esc(gegevens.notitie)}</textarea>

                        <button
                            type="button"
                            class="opslaan-button"
                            onclick="opslaanKalenderNotitie(${index})">
                            💾 Notitie opslaan
                        </button>

                    </div>
                `;
            }

        } else {

            const activiteit = gegevens;

            const tijdTekst = activiteit.eindtijd
                ? `${activiteit.starttijd} - ${activiteit.eindtijd}`
                : activiteit.starttijd;

html += `
    <div class="kalender-activiteit-regel">

        <div class="kalender-activiteit-info">
            <span class="kalender-activiteit-tijd">
                ${tijdTekst || ""}
            </span>

            <span class="kalender-activiteit-omschrijving">
                ${esc(activiteit.omschrijving)}
            </span>
        </div>

        <span class="kalender-activiteit-bedrag"></span>

       <div class="kalender-activiteit-acties">

    <button
        type="button"
        class="kalender-acties-toggle"
        onclick="toggleKalenderActiviteitActies(${index})"
        aria-label="Meer activiteitacties">
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m7 10 5 5 5-5"/>
        </svg>
    </button>

    ${openKalenderActiviteitActies === index ? `
        <div class="kalender-acties-menu">

            <button
                type="button"
                onclick="toggleKalenderBewerkActiviteit(${index})">
                Bewerken
            </button>

            <button
                type="button"
                class="verwijder"
                onclick="verwijderActiviteitUitKalender(${index})">
                Verwijderen
            </button>

        </div>
    ` : ""}

</div>
</div>
</div>
`;

            if (openKalenderBewerkActiviteit === index) {
                html += `
                    <div class="bewerk-paneel kalender-bewerk-paneel">
                        <label>Omschrijving</label>
                        <input
                            type="text"
                            id="kalender-activiteit-omschrijving-${index}"
                           value="${esc(activiteit.omschrijving)}">

                        <label>Datum</label>
                        <input
                            type="date"
                            id="kalender-activiteit-datum-${index}"
                            value="${activiteit.datum}">

                        <label>Starttijd</label>
                        <input
                            type="time"
                            id="kalender-activiteit-start-${index}"
                            value="${activiteit.starttijd}">

                        <label>Eindtijd</label>
                        <input
                            type="time"
                            id="kalender-activiteit-einde-${index}"
                            value="${activiteit.eindtijd || ""}">

                       <button
    type="button"
    class="opslaan-button"
    onclick="opslaanKalenderActiviteit(${index})">
                            Wijzigingen opslaan
                        </button>
                    </div>
                `;
            }
        }
    });

    if (dagLessen.some(les => isBetaaldeLes(les))) {
        html += `
            <div class="kalender-dag-totaal">
                <span>Dagomzet</span>
                <span>${euroFormatter.format(dagTotaal)}</span>
            </div>
        `;
    }

    overzicht.innerHTML = html;
}

// =========================
// DASHBOARD MAANDSELECTIE
// =========================

function vulDashboardMaandKeuze() {

    const keuze = document.getElementById("dashboardMaandKeuze");

    if (!keuze) return;

    const huidigeDatum = new Date();

    const lesJaren = lessen
        .map(les => Number(String(les.datum).slice(0, 4)))
        .filter(jaar => Number.isFinite(jaar));

    const eersteJaar = Math.min(
        huidigeDatum.getFullYear() - 5,
        ...lesJaren
    );

    const laatsteJaar = Math.max(
        huidigeDatum.getFullYear() + 5,
        ...lesJaren
    );

    let opties = "";

    for (let jaar = eersteJaar; jaar <= laatsteJaar; jaar++) {

        for (let maand = 0; maand < 12; maand++) {

            const waarde =
                `${jaar}-${String(maand + 1).padStart(2, "0")}`;

            const tekst = new Date(jaar, maand, 1)
                .toLocaleDateString("nl-NL", {
                    month: "long",
                    year: "numeric"
                });

            opties += `
                <option value="${waarde}">
                    ${tekst.charAt(0).toUpperCase() + tekst.slice(1)}
                </option>
            `;
        }
    }

    keuze.innerHTML = opties;

    keuze.value =
        `${dashboardJaar}-${String(dashboardMaand + 1).padStart(2, "0")}`;
}


function kiesDashboardMaand() {

    const waarde =
        document.getElementById("dashboardMaandKeuze").value;

    const [jaar, maand] = waarde.split("-").map(Number);

    dashboardJaar = jaar;
    dashboardMaand = maand - 1;

    updateDashboard();
}


function veranderDashboardMaand(richting) {

    const nieuweDatum = new Date(
        dashboardJaar,
        dashboardMaand + richting,
        1
    );

    dashboardJaar = nieuweDatum.getFullYear();
    dashboardMaand = nieuweDatum.getMonth();

    updateDashboard();
}


// =========================
// Dashboard
// =========================

function vulVoortgangSeizoenKeuze() {

    const keuze = document.getElementById("voortgangSeizoenKeuze");

    if (!keuze) return;

    keuze.innerHTML = "";

    // Actief seizoen
    if (actiefSeizoen) {
        const optieActief = document.createElement("option");
        optieActief.value = "actief";
        optieActief.textContent = actiefSeizoen.naam + " (actief)";
        keuze.appendChild(optieActief);
    }

    // Eerdere en geplande seizoenen
    alleSeizoenen
        .filter(seizoen =>
            !actiefSeizoen ||
            Number(seizoen.id) !== Number(actiefSeizoen.id)
        )
        .forEach(seizoen => {

            const optie = document.createElement("option");

            optie.value = String(seizoen.id);
            optie.textContent = seizoen.naam;

            keuze.appendChild(optie);
        });

    // Eerder gekozen seizoen behouden
    const bestaat = [...keuze.options].some(
        optie => optie.value === String(voortgangSeizoenId)
    );

    if (!bestaat) {
        voortgangSeizoenId = actiefSeizoen ? "actief" : "";
    }

    keuze.value = voortgangSeizoenId;
}

function kiesVoortgangSeizoen() {

    const keuze = document.getElementById("voortgangSeizoenKeuze");

    if (!keuze) return;

    voortgangSeizoenId = keuze.value;

    updateDashboard();
}

function vulFinancieelSeizoenKeuze() {

    const keuze = document.getElementById("financieelSeizoenKeuze");

    if (!keuze) return;

    keuze.innerHTML = "";

    // Actief seizoen
    if (actiefSeizoen) {
        const optieActief = document.createElement("option");
        optieActief.value = "actief";
        optieActief.textContent = actiefSeizoen.naam + " (actief)";
        keuze.appendChild(optieActief);
    }

    // Afgesloten seizoenen
    alleSeizoenen
        .filter(seizoen =>
            !actiefSeizoen ||
            Number(seizoen.id) !== Number(actiefSeizoen.id)
        )
        .forEach(seizoen => {

            const optie = document.createElement("option");

            optie.value = String(seizoen.id);
            optie.textContent = seizoen.naam;

            keuze.appendChild(optie);
        });

    // Geselecteerd seizoen herstellen
    const bestaat = [...keuze.options].some(
        optie => optie.value === String(financieelSeizoenId)
    );

    if (!bestaat) {
        financieelSeizoenId = actiefSeizoen ? "actief" : "";
    }

    keuze.value = financieelSeizoenId;

    // Selectie koppelen
    if (!keuze.dataset.listenerToegevoegd) {

        keuze.addEventListener("change", function () {

            financieelSeizoenId = this.value;
            updateDashboard();

        });

        keuze.dataset.listenerToegevoegd = "true";
    }
}

function isBetaaldeLes(les) {

    // Bestaande privé- en groepslessen behouden
    if (["prive", "groep"].includes(les.type)) {
        return true;
    }

    // Zelf aangemaakte categorieën tellen mee
    // wanneer het geregistreerde tarief hoger is dan nul
    if (les.type === "categorie") {
        return Number(les.tarief) > 0;
    }

    return false;
}

async function bevestigCategorieenInstellingen() {

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        toonMelding("Je moet ingelogd zijn.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De bevestiging kon niet worden opgeslagen.");
    return;
}
    

    const { error } = await supabaseClient
        .from("GebruikersInstellingen")
        .update({
            categorieen_bevestigd: true,
            bijgewerkt_op: new Date().toISOString()
        })
        .eq("user_id", user.id);

    if (error) {
        console.error("Categoriebevestiging opslaan mislukt:", error);
        toonMelding("Opslaan mislukt.");
        return;
    }

    gebruikersOnboarding.categorieen_bevestigd = true;

    updateDashboard();

    toonMelding("Lestypes en tarieven bevestigd.");
}

async function bevestigSeizoenRooster() {

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        toonMelding("Je moet ingelogd zijn.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De seizoenbevestiging kon niet worden opgeslagen.");
    return;
}

    if (!actiefSeizoen) {
        toonMelding("Maak eerst een seizoen aan.");
        return;
    }

    const { error } = await supabaseClient
        .from("GebruikersInstellingen")
        .update({
            seizoen_rooster_bevestigd: true,
            bijgewerkt_op: new Date().toISOString()
        })
        .eq("user_id", user.id);

    if (error) {
        console.error("Seizoenbevestiging mislukt:", error);
        toonMelding("Opslaan mislukt.");
        return;
    }

    gebruikersOnboarding.seizoen_rooster_bevestigd = true;

    updateDashboard();

    toonMelding("Seizoen en rooster bevestigd.");
}

function renderOnboardingChecklist() {

    const kaart = document.getElementById("onboardingChecklist");
    const taken = document.getElementById("onboardingChecklistTaken");
    const voortgangBalk = document.getElementById("onboardingVoortgangBalk");
    const voortgangTekst = document.getElementById("onboardingVoortgangTekst");

    if (!kaart || !taken || !voortgangBalk || !voortgangTekst) return;

    const gebruikerId = gebruikersOnboarding?.user_id;

if (
    gebruikerId &&
    localStorage.getItem(
        `ontdekAdministratieVerborgen_${gebruikerId}`
    ) === "true"
) {
    kaart.style.display = "none";
    return;
}

    const categorieenBevestigd =
        gebruikersOnboarding?.categorieen_bevestigd === true;

    const seizoenRoosterBevestigd =
        gebruikersOnboarding?.seizoen_rooster_bevestigd === true;

    const heeftActiefSeizoen = !!actiefSeizoen;

    const afgerond =
        Number(categorieenBevestigd) +
        Number(seizoenRoosterBevestigd);

    const totaal = 2;
    const allesAfgerond = afgerond === totaal;

    kaart.style.display = "";

    // Kop en voortgang aanpassen
    const kop = kaart.querySelector(".onboarding-checklist-kop");
    const voortgang = kaart.querySelector(".onboarding-checklist-voortgang");

    if (allesAfgerond) {

        kop.innerHTML = `
            <div>
                <div class="onboarding-ontdek-kop">
    <div>
        <h2>Ontdek je administratie</h2>
        <p>Bekijk wat je allemaal uit je administratie kunt halen.</p>
    </div>

    <button
        type="button"
        class="onboarding-ontdek-sluiten"
        onclick="verbergOntdekAdministratie()"
        aria-label="Ontdek je administratie verbergen">
        &times;
    </button>
</div>
            </div>
        `;

        voortgang.style.display = "none";

        // Alleen de informatieve onderdelen tonen
        taken.innerHTML = `
            <div class="onboarding-taak onboarding-info">
                <div>
                    <strong>Financieel overzicht</strong>
                    <p>Bekijk je omzet, btw en financiële resultaten.</p>
                </div>
                <button onclick="openOnboardingUitleg('financien')">
                    Bekijk
                </button>
            </div>

            <div class="onboarding-taak onboarding-info">
                <div>
                    <strong>Kalender en planning</strong>
                    <p>Ontdek hoe je je geregistreerde lessen en planning kunt bekijken.</p>
                </div>
                <button onclick="openOnboardingUitleg('kalender')">
                    Bekijk
                </button>
            </div>
        `;

        return;
    }

    // Onboarding nog niet afgerond
    kop.innerHTML = `
        <div>
            <h2>Je administratie instellen</h2>
            <p>Doorloop deze stappen om aan de slag te gaan.</p>
        </div>
    `;

    voortgang.style.display = "";

    voortgangBalk.style.width =
        `${(afgerond / totaal) * 100}%`;

    voortgangTekst.textContent =
        `${afgerond} van ${totaal} afgerond`;

    taken.innerHTML = `
        <div class="onboarding-taak ${categorieenBevestigd ? "afgerond" : ""}">
            <div>
                <strong>${categorieenBevestigd ? "✓" : "1."} Lestypes en tarieven</strong>
                <p>Controleer of je categorieën en tarieven goed staan.</p>
            </div>
            ${categorieenBevestigd ? "" : `
                <button onclick="openInstellingenOnderdeel('categorieen')">
                    Instellen
                </button>
                <button onclick="bevestigCategorieenInstellingen()">
                    Bevestigen
                </button>
            `}
        </div>

        <div class="onboarding-taak ${seizoenRoosterBevestigd ? "afgerond" : ""}">
            <div>
                <strong>${seizoenRoosterBevestigd ? "✓" : "2."} Seizoen en rooster</strong>
                <p>
                    ${seizoenRoosterBevestigd
                        ? "Je seizoen en rooster zijn gecontroleerd."
                        : heeftActiefSeizoen
                            ? "Controleer je huidige seizoen en het bijbehorende rooster."
                            : "Maak eerst een seizoen aan en stel je lesweken in."
                    }
                </p>
            </div>

            ${seizoenRoosterBevestigd ? "" : heeftActiefSeizoen ? `
                <button onclick="bevestigSeizoenRooster()">
                    Seizoen en rooster bevestigen
                </button>
            ` : `
                <button onclick="startNieuwSeizoen()">
                    Seizoen aanmaken
                </button>
            `}
        </div>

        <div class="onboarding-taak onboarding-info">
            <div>
                <strong>3. Financieel overzicht</strong>
                <p>Bekijk je omzet, btw en financiële resultaten.</p>
            </div>
            <button onclick="openOnboardingUitleg('financien')">
                Bekijk
            </button>
        </div>

        <div class="onboarding-taak onboarding-info">
            <div>
                <strong>4. Kalender en planning</strong>
                <p>Ontdek hoe je je geregistreerde lessen en planning kunt bekijken.</p>
            </div>
            <button onclick="openOnboardingUitleg('kalender')">
                Bekijk
            </button>
        </div>
    `;
}

function verbergOntdekAdministratie() {

    const gebruikerId = gebruikersOnboarding?.user_id;

    if (!gebruikerId) {
        console.error("Gebruikers-ID ontbreekt.");
        return;
    }

    const sleutel = `ontdekAdministratieVerborgen_${gebruikerId}`;

    localStorage.setItem(sleutel, "true");

    const kaart = document.getElementById("onboardingChecklist");

    if (kaart) {
        kaart.style.display = "none";
    }
}

function updateDashboard() {

    // Vandaag
    
    const lessenVandaag =
        lessen.filter(
            les => les.datum === vandaag()
        );

    // Begin en einde van deze week (maandag t/m zondag)
const vandaagDatum = new Date();
vandaagDatum.setHours(0, 0, 0, 0);

const maandag = new Date(vandaagDatum);
const dagVanDeWeek = maandag.getDay();

maandag.setDate(
    maandag.getDate() - (dagVanDeWeek === 0 ? 6 : dagVanDeWeek - 1)
);

const zondag = new Date(maandag);
zondag.setDate(maandag.getDate() + 6);

const datumNaarString = datum =>
    datum.getFullYear() + "-" +
    String(datum.getMonth() + 1).padStart(2, "0") + "-" +
    String(datum.getDate()).padStart(2, "0");

const maandagString = datumNaarString(maandag);
const zondagString = datumNaarString(zondag);

// Maandselectie bijwerken
vulDashboardMaandKeuze();

const maandSleutel =
    `${dashboardJaar}-${String(dashboardMaand + 1).padStart(2, "0")}`;

const beginGeselecteerdeMaand = `${maandSleutel}-01`;

const eindeGeselecteerdeMaand =
    datumNaarString(new Date(dashboardJaar, dashboardMaand + 1, 0));

// Alleen echte lessen tellen mee
const isEchteLes = les => {
    if (["prive", "groep"].includes(les.type)) {
        return true;
    }

    if (les.type !== "categorie") {
        return false;
    }

    const categorie = categorieen.find(
        c => Number(c.id) === Number(les.categorie_id)
    );

    return categorie?.categorie_type === "les";
};

const lessenDezeWeek = lessen.filter(les =>
    les.datum >= maandagString &&
    les.datum <= zondagString &&
    isEchteLes(les)
);

const lessenGeselecteerdeMaand = lessen.filter(les =>
    les.datum >= beginGeselecteerdeMaand &&
    les.datum <= eindeGeselecteerdeMaand &&
    isEchteLes(les)
);

const lessenDezeMaand = lessen.filter(les =>
    les.datum &&
    les.datum.startsWith(maandSleutel) &&
    isBetaaldeLes(les)
);
    
const aantalLessenVandaag = lessenVandaag.filter(isEchteLes).length;
const aantalLessenDezeWeek = lessenDezeWeek.length;
const aantalLessenDezeMaand = lessenGeselecteerdeMaand.length;
    
   const priveAantal =
    lessenVandaag.filter(les => {
        if (les.type === "prive") return true;

        const categorie = categorieen.find(
            c => Number(c.id) === Number(les.categorie_id)
        );

        return categorie &&
            categorie.categorie_type === "les" &&
            categorie.naam.trim().toLowerCase() === "privéles";
    }).length;

const groepAantal =
    lessenVandaag.filter(les => {
        if (les.type === "groep") return true;

        const categorie = categorieen.find(
            c => Number(c.id) === Number(les.categorie_id)
        );

        return categorie &&
            categorie.categorie_type === "les" &&
            categorie.naam.trim().toLowerCase() === "groepsles";
    }).length;

    const omzetIncl = lessenVandaag.reduce(
    (totaal, les) =>
        totaal + (
            isBetaaldeLes(les)
                ? Number(les.tarief) || 0
                : 0
        ),
    0
);
    
let vandaagHtml = "";

[...lessenVandaag]
    .sort((a, b) => a.tijdstip.localeCompare(b.tijdstip))
    .forEach((les) => {

  const categorie = categorieen.find(
    c => Number(c.id) === Number(les.categorie_id)
);

const naam = les.type === "vakantie"
    ? "Vakantie"
    : les.categorie_naam
    ? esc(les.categorie_naam)
    : categorie?.naam
    ? esc(categorie.naam)
    : les.type === "prive"
    ? "🎾 Privéles"
    : les.type === "groep"
    ? "👥 Groepsles"
    : les.type === "afwezig"
    ? "Leerling afwezig"
    : les.type === "weersomstandigheden"
    ? "Weersomstandigheden"
    : les.type === "trainer_afwezig"
    ? "Trainer afwezig"
    : les.type === "uitgevallen"
    ? "Uitgevallen"
    : les.type === "uitval"
    ? "Uitval"
    : "Overige registratie";
        
    vandaagHtml += `
        <div class="les-item-compact">

          <span class="vandaag-tijd ${les.type === "vakantie" ? "vandaag-vakantie" : ""}">
    ${les.type === "vakantie" ? "Vakantie" : les.tijdstip}
</span>

${les.type !== "vakantie" ? `
    <span class="vandaag-type">
        ${naam}
    </span>
` : ""}
            <span class="vandaag-bedrag">
                ${les.tarief > 0 ? "€" + Math.round(les.tarief) : ""}
            </span>

            <button
                class="verwijder-klein"
                onclick="verwijderLes(${lessenVandaag.indexOf(les)})">
                🗑️
            </button>

        </div>
    `;
});

const lessenLijst = document.getElementById("lessenLijst");
if (lessenLijst) {
    lessenLijst.innerHTML = vandaagHtml;
}
    
   // Totale omzet van alle betaalde lessen

const totaalOmzet = lessen
    .filter(les => isBetaaldeLes(les))
    .reduce(
        (totaal, les) => totaal + (Number(les.tarief) || 0),
        0
    );

  // Totale btw berekenen op basis van het percentage per les

let totaalBTW = 0;

lessen.forEach(les => {

    if (!isBetaaldeLes(les)) return;

    const tarief = Number(les.tarief) || 0;

    const percentage = Number(
        les.btw_percentage ?? btwPercentage
    );

    const omzetExcl = tarief / (1 + percentage / 100);

    totaalBTW += tarief - omzetExcl;
});

const totaalOmzetExcl = totaalOmzet - totaalBTW;
   // Dashboard cijfers

document.getElementById("aantalLessenVandaag").innerText =
    aantalLessenVandaag;

document.getElementById("aantalLessenDezeWeek").innerText =
    aantalLessenDezeWeek;

document.getElementById("aantalLessenDezeMaand").innerText =
    aantalLessenDezeMaand;

const maandOmzetIncl = lessenDezeMaand.reduce(
    (totaal, les) => totaal + (Number(les.tarief) || 0),
    0
);

// Btw deze maand berekenen op basis van het percentage per les

let maandBtw = 0;

lessenDezeMaand.forEach(les => {

    if (!isBetaaldeLes(les)) return;

    const tarief = Number(les.tarief) || 0;

    const percentage = Number(
        les.btw_percentage ?? btwPercentage
    );

    const omzetExcl = tarief / (1 + percentage / 100);

    maandBtw += tarief - omzetExcl;
});

const maandOmzetExcl = maandOmzetIncl - maandBtw;

const dashboardLessenElement =
    document.getElementById("dashboardLessen");

if (dashboardLessenElement) {
    dashboardLessenElement.innerText =
        lessenDezeMaand.length;
}

document.getElementById("dashboardOmzetIncl").innerText =
    euro(maandOmzetIncl);

// Financieel overzicht geselecteerd seizoen

const geselecteerdSeizoen =
    financieelSeizoenId === "actief"
        ? actiefSeizoen
        : alleSeizoenen.find(
            seizoen =>
                String(seizoen.id) === String(financieelSeizoenId)
        );

const dashboardSeizoenLessen = geselecteerdSeizoen
    ? lessen.filter(les =>
        Number(les.seizoen_id) === Number(geselecteerdSeizoen.id) &&
        isBetaaldeLes(les)
    )
    : [];

const seizoenOmzetIncl = dashboardSeizoenLessen.reduce(
    (totaal, les) => totaal + (Number(les.tarief) || 0),
    0
);

// Btw geselecteerd seizoen berekenen per les

let seizoenBtw = 0;

dashboardSeizoenLessen.forEach(les => {

    const tarief = Number(les.tarief) || 0;

    const percentage = Number(
        les.btw_percentage ??
        geselecteerdSeizoen?.btw_percentage ??
        btwPercentage
    );

    const omzetExcl = tarief / (1 + percentage / 100);

    seizoenBtw += tarief - omzetExcl;
});

const seizoenOmzetExcl = seizoenOmzetIncl - seizoenBtw;

document.getElementById("seizoenOmzet").innerText =
    euro(seizoenOmzetIncl);

document.getElementById("seizoenBTW").innerText =
    euro(seizoenBtw);

document.getElementById("seizoenLessen").innerText =
    dashboardSeizoenLessen.length;

document.getElementById("dashboardBtw").innerText =
    euro(maandBtw);

document.getElementById("dashboardOmzetExcl").innerText =
    euro(maandOmzetExcl);
    
    document.getElementById("kaartIncl").innerText =
        euro(omzetIncl);

    document.getElementById("kaartTotaalOmzet").innerText =
        euro(totaalOmzet);

    document.getElementById("kaartTotaalBTW").innerText =
        euro(totaalBTW);

   const echteLessen = lessen.filter(les =>
    isBetaaldeLes(les)
).length;

document.getElementById("kaartTotaalLessen").innerText =
echteLessen;

    document.getElementById("alleLessenTitel").innerText =
    `Alle registraties (${lessen.length})`;


// Alle registraties: chronologisch overzicht met zoeken en filteren

const zoekVeld = document.getElementById("registratiesZoeken");
const datumFilter = document.getElementById("registratiesDatumFilter");
const typeFilter = document.getElementById("registratiesTypeFilter");

// Voorkom dat eventlisteners meerdere keren worden toegevoegd
if (zoekVeld && !zoekVeld.dataset.listenerToegevoegd) {
    zoekVeld.addEventListener("input", updateDashboard);
    zoekVeld.dataset.listenerToegevoegd = "true";
}

if (typeFilter && !typeFilter.dataset.listenerToegevoegd) {
    typeFilter.addEventListener("change", updateDashboard);
    typeFilter.dataset.listenerToegevoegd = "true";
}

if (datumFilter && !datumFilter.dataset.listenerToegevoegd) {
    datumFilter.addEventListener("change", updateDashboard);
    datumFilter.dataset.listenerToegevoegd = "true";
}    

const zoekterm = zoekVeld?.value.trim().toLowerCase() || "";
const gekozenType = typeFilter?.value || "alles";
const gekozenDatum = datumFilter?.value || "";

// Bepalen of een registratie les of uitval is
const isUitvalRegistratie = les => {

    const categorie = categorieen.find(
        c => Number(c.id) === Number(les.categorie_id)
    );

    // Als de categorie bekend is, is het categorie_type leidend
    if (categorie) {
        return categorie.categorie_type === "uitval";
    }

    // Terugvallen op het type bij oudere registraties
    return !["prive", "groep", "categorie"].includes(les.type);
};

// Registraties filteren
const gefilterdeRegistraties = lessen
    .filter(les => {

        const isUitval = isUitvalRegistratie(les);

        if (gekozenType === "les" && isUitval) return false;
        if (gekozenType === "uitval" && !isUitval) return false;
        if (gekozenDatum && les.datum !== gekozenDatum) return false;

        const naam = les.categorie_naam || les.type || "";

        const datum = les.datum
            ? formatteerDatum(les.datum)
            : "";

        const zoekTekst =
            `${naam} ${les.type || ""} ${les.datum || ""} ${datum} ${les.tijdstip || ""}`
                .toLowerCase();

        return zoekTekst.includes(zoekterm);
    })
    .sort((a, b) => {

        const datumA = `${a.datum || ""}T${a.tijdstip || "00:00"}`;
        const datumB = `${b.datum || ""}T${b.tijdstip || "00:00"}`;

        return datumB.localeCompare(datumA);
    });

// Titel bijwerken
document.getElementById("alleLessenTitel").innerText =
    `Alle registraties (${gefilterdeRegistraties.length})`;

// Registraties weergeven
let alleLessenHtml = "";

gefilterdeRegistraties.forEach(les => {

    
    const categorie = categorieen.find(
    c => Number(c.id) === Number(les.categorie_id)
);

const naam = les.categorie_naam
    ? esc(les.categorie_naam)
    : categorie?.naam
    ? esc(categorie.naam)
    : les.type === "prive"
    ? "🎾 Privéles"
    : les.type === "groep"
    ? "👥 Groepsles"
    : les.type === "afwezig"
    ? "Leerling afwezig"
    : les.type === "weersomstandigheden"
    ? "Weersomstandigheden"
    : les.type === "trainer_afwezig"
    ? "Trainer afwezig"
    : les.type === "vakantie"
    ? "Vakantie"
    : les.type === "uitgevallen"
    ? "Uitgevallen"
    : les.type === "uitval"
    ? "Uitval"
    : "Overige registratie";

    alleLessenHtml += `
        <div class="les-item-compact">
            <span class="les-tijdstip">
                ${les.tijdstip || ""}
            </span>

            <div class="les-info">
                <span class="les-naam">${naam}</span>
                <span class="les-datum">
                    ${formatteerDatum(les.datum)}
                </span>
            </div>
        </div>
    `;
});

document.getElementById("alleLessenLijst").innerHTML =
    alleLessenHtml || "<p>Geen registraties gevonden.</p>";

// Uitklapbare weergave
document.getElementById("alleLessenInhoud").style.display =
    alleLessenOpen ? "block" : "none";

document.getElementById("alleLessenToggle").textContent =
    alleLessenOpen ? "▲" : "▼";

// Seizoensmonitor op basis van het opgeslagen seizoensrooster
    
const geselecteerdVoortgangSeizoen =
    voortgangSeizoenId === "actief"
        ? actiefSeizoen
        : alleSeizoenen.find(
            seizoen =>
                String(seizoen.id) === String(voortgangSeizoenId)
        );
   const statusElement =
    document.getElementById("voortgangSeizoenStatus");

const periodeElement =
    document.getElementById("voortgangSeizoenPeriode");

if (statusElement && periodeElement) {

    const status = geselecteerdVoortgangSeizoen?.status || "onbekend";

    statusElement.textContent =
        status.charAt(0).toUpperCase() + status.slice(1);

    const start = geselecteerdVoortgangSeizoen?.startdatum;
    const eind = geselecteerdVoortgangSeizoen?.einddatum;

    const formatDatum = datum =>
        datum
            ? new Date(datum + "T12:00:00").toLocaleDateString("nl-NL", {
                day: "numeric",
                month: "short",
                year: "numeric"
            })
            : "Onbekend";

    periodeElement.textContent =
        `${formatDatum(start)} – ${formatDatum(eind)}`;
} 
    
const weekdagen = {
    maandag: {},
    dinsdag: {},
    woensdag: {},
    donderdag: {},
    vrijdag: {},
    zaterdag: {},
    zondag: {}
};

const dagNamen = {
    sunday: "zondag",
    monday: "maandag",
    tuesday: "dinsdag",
    wednesday: "woensdag",
    thursday: "donderdag",
    friday: "vrijdag",
    saturday: "zaterdag"
};

const aantalWeken =
    Number(geselecteerdVoortgangSeizoen?.seizoen_weken) || 0;


// Het opgeslagen rooster blijft leidend voor de seizoensadministratie
const opgeslagenRooster = Array.isArray(geselecteerdVoortgangSeizoen?.rooster)
    ? geselecteerdVoortgangSeizoen.rooster
    : [];

// Alleen lessen uit het geselecteerde seizoen
const seizoenLessen = geselecteerdVoortgangSeizoen
    ? lessen.filter(les =>
        Number(les.seizoen_id) === Number(geselecteerdVoortgangSeizoen.id) &&
        les.telt_mee_seizoen === true
    )
    : [];
    
    console.log("SEIZOENSMONITOR CONTROLE", {
    actiefSeizoenId: actiefSeizoen?.id,
    actiefSeizoenNaam: actiefSeizoen?.naam,

    totaalAantalLessen: lessen.length,

    lessenMetActiefSeizoen: lessen.filter(
        les => String(les.seizoen_id) === String(actiefSeizoen?.id)
    ).length,

    aantalVasteLessen: lessen.filter(
        les => les.vast_moment === true
    ).length,

    seizoenIdsInLessen: [
        ...new Set(lessen.map(les => les.seizoen_id))
    ],

    voorbeeldLessen: lessen.slice(0, 5).map(les => ({
        seizoen_id: les.seizoen_id,
        type: les.type,
        vast_moment: les.vast_moment
    }))
});

// Bepalen welke vaste momenten daadwerkelijk nog bestaan
const actueleVasteMomenten = new Set();

seizoenLessen.forEach(les => {

    if (
        les.vast_moment !== true ||
        !les.datum ||
        !les.tijdstip
    ) return;

    const datum = new Date(les.datum + "T12:00:00");

    if (Number.isNaN(datum.getTime())) return;

    const dagen = [
        "zondag",
        "maandag",
        "dinsdag",
        "woensdag",
        "donderdag",
        "vrijdag",
        "zaterdag"
    ];

    const dag = dagen[datum.getDay()];

    actueleVasteMomenten.add(`${dag}|${les.tijdstip}`);
});

// Alleen bestaande vaste momenten zichtbaar maken
opgeslagenRooster.forEach(moment => {

    const dag = dagNamen[moment.dag] || moment.dag;

    if (!weekdagen[dag] || !moment.tijdstip) return;

    const sleutel = `${dag}|${moment.tijdstip}`;

    if (!actueleVasteMomenten.has(sleutel)) return;

    weekdagen[dag][moment.tijdstip] = 0;
});

// Lessen bij het juiste roostermoment tellen
seizoenLessen.forEach(les => {

    if (!les.datum || !les.tijdstip) return;

    const datum = new Date(les.datum + "T12:00:00");

    const dagen = [
        "zondag",
        "maandag",
        "dinsdag",
        "woensdag",
        "donderdag",
        "vrijdag",
        "zaterdag"
    ];

    const dag = dagen[datum.getDay()];

    if (!weekdagen[dag]) return;

    if (
        Object.prototype.hasOwnProperty.call(
            weekdagen[dag],
            les.tijdstip
        )
    ) {
        weekdagen[dag][les.tijdstip]++;
    }
});

// Seizoensmonitor opbouwen
let seizoenHtml = "";

Object.entries(weekdagen).forEach(([dag, tijden]) => {

    const aantalMomenten = Object.keys(tijden).length;

    if (aantalMomenten === 0) return;

    const totaalDag = Object.values(tijden)
        .reduce((totaal, aantal) => totaal + aantal, 0);

    const doelDag = aantalMomenten * aantalWeken;

const percentageDag = doelDag > 0
    ? Math.min(100, (totaalDag / doelDag) * 100)
    : 0;

seizoenHtml += `
    <div
        class="dag-header"
        onclick="toggleSeizoensDag('${dag}')">

        <div class="dag-header-info">
            <span>
                ${openSeizoensDagen[dag] ? "▼" : "▶"}
                ${dag.charAt(0).toUpperCase() + dag.slice(1)}
            </span>

            <strong>${totaalDag} / ${doelDag}</strong>
        </div>

        <div class="dag-voortgang">
            <div
                class="dag-voortgang-balk"
                style="width: ${percentageDag}%">
            </div>
        </div>
    </div>
`;

    if (!openSeizoensDagen[dag]) return;

    Object.entries(tijden)
        .sort(([tijdA], [tijdB]) => tijdA.localeCompare(tijdB))
        .forEach(([tijd, aantal]) => {

            const percentage = aantalWeken > 0
                ? Math.min(100, (aantal / aantalWeken) * 100)
                : 0;

            seizoenHtml += `
                <div class="regel">

                    <span>${tijd}</span>

                    <div class="voortgang">
                        <div
                            class="voortgang-balk"
                            style="width: ${percentage}%">
                        </div>
                    </div>

                    <strong>${aantal}/${aantalWeken}</strong>

                </div>
            `;
        });
});

const monitor = document.getElementById("seizoensMonitor");

if (monitor) {
    monitor.innerHTML = seizoenHtml ||
        "<p>Er zijn nog geen roostermomenten ingesteld.</p>";
}

updateSeizoensTotaal(geselecteerdVoortgangSeizoen);

tekenKalender();

renderOnboardingChecklist();

updateDashboardOmzetGrafiek();

}

function updateDashboardOmzetGrafiek() {

    const grafiek = document.getElementById("dashboardOmzetGrafiek");
    if (!grafiek) return;

    const vandaagString = vandaag();
    const vandaagDatum = new Date(vandaagString + "T12:00:00");

    const maanden = [];

    // Laatste 6 maanden, inclusief huidige maand
    for (let i = 5; i >= 0; i--) {
        const datum = new Date(
            vandaagDatum.getFullYear(),
            vandaagDatum.getMonth() - i,
            1
        );

        const sleutel =
            `${datum.getFullYear()}-${String(datum.getMonth() + 1).padStart(2, "0")}`;

        maanden.push({
            sleutel,
            naam: datum.toLocaleDateString("nl-NL", {
                month: "short"
            }),
            omzet: 0
        });
    }

    // Alleen betaalde, echte lessen tot en met vandaag
    lessen.forEach(les => {

        if (!les.datum || les.datum > vandaagString) return;
        if (!isBetaaldeLes(les)) return;

        let isEchteLes = false;

        if (["prive", "groep"].includes(les.type)) {
            isEchteLes = true;
        } else if (les.type === "categorie") {

            const categorie = categorieen.find(
                c => Number(c.id) === Number(les.categorie_id)
            );

            isEchteLes = categorie?.categorie_type === "les";
        }

        if (!isEchteLes) return;

        const maand = maanden.find(
            m => m.sleutel === les.datum.substring(0, 7)
        );

        if (maand) {
            maand.omzet += Number(les.tarief) || 0;
        }
    });

    const hoogsteOmzet = Math.max(
        ...maanden.map(maand => maand.omzet),
        1
    );

    grafiek.innerHTML = `
        <div class="dashboard-omzet-grafiek">
            ${maanden.map(maand => {

                const hoogte = (maand.omzet / hoogsteOmzet) * 100;

                return `
                    <div class="dashboard-omzet-maand">
                        <strong>${euro(maand.omzet)}</strong>

                        <div class="dashboard-omzet-balk-container">
                            <div
                                class="dashboard-omzet-balk"
                                style="height: ${hoogte}%">
                            </div>
                        </div>

                        <span>${maand.naam}</span>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}

// =========================
// Helpers
// =========================
function verwijderEmoji(waarde) {
    return String(waarde ?? "")
        .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}\p{Emoji_Modifier}\uFE0F\u200D]/gu, "")
        .replace(/\s+/g, " ")
        .trim();
}

function esc(waarde) {
    return String(waarde ?? "").replace(/[&<>"']/g, teken => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[teken]));
}

function opslaan() {

    localStorage.setItem(
        "lessen",
        JSON.stringify(lessen)
    );
}

function opslaanActiviteiten() {

    localStorage.setItem(
        "activiteiten",
        JSON.stringify(activiteiten)
    );
}

function vandaag() {
    return datumNaarString(new Date());
}

function huidigeTijd() {

    return new Date()
        .toLocaleTimeString(
            "nl-NL",
            {
                hour: "2-digit",
                minute: "2-digit"
            }
        );
}

function euro(bedrag) {

    return Number(bedrag)
        .toLocaleString(
            "nl-NL",
            {
                style: "currency",
                currency: "EUR"
            }
        );
}

function toonDatum() {

    const opties = {

        weekday: "long",

        day: "numeric",

        month: "long"
    };

    document.getElementById("datum").innerText =
        new Date()
            .toLocaleDateString(
                "nl-NL",
                opties
            )
}

function formatteerDatum(datum) {

    return new Date(datum)
        .toLocaleDateString(
            "nl-NL",
            {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric"
            }
        );

}

function closePopup() {

    document.getElementById("overlay")
        .classList.remove("open");

    document.getElementById("fabSubMenu")
        .classList.remove("open");

    document.getElementById("fabMenu")
        .classList.remove("open");

    document.getElementById("fab").textContent = "+";

    document.getElementById("fabBlurOverlay")
    ?.classList.remove("open");
}

async function registreerPopupLes() {

    const datum = document.getElementById("popupDatum").value;
    const tijd = document.getElementById("popupTijd").value;
    const type = document.getElementById("popupType").value;

    if (!datum || !tijd) {
        toonMelding("Vul datum en tijd in");
        return;
    }

    const isCategorie =
        type === "categorie" && geselecteerdeCategorie !== null;

    const isUitvalCategorie =
    type === "uitval" &&
    geselecteerdeUitvalCategorie !== null;

if (type === "uitval" && !isUitvalCategorie) {
    toonMelding("Selecteer eerst een uitvalcategorie.");
    return;
}

// Uitvalcategorie registreren
if (isUitvalCategorie) {

    const nieuweUitval = {
        datum: datum,
        tijdstip: tijd,
        type: "uitval",
        categorie_id: geselecteerdeUitvalCategorie.id,
        categorie_naam: geselecteerdeUitvalCategorie.naam,
        notitie: document.getElementById("popupUitvalNotitie")?.value.trim() || "",
        tarief: 0,
        btw_percentage: 0,
        vast_moment: false
    };

    const opgeslagenUitval =
        await voegLesToeAanSupabase(nieuweUitval);

    if (!opgeslagenUitval) {
        return;
    }

    lessen.push(opgeslagenUitval);

    opslaan();
    updateDashboard();

    const [uren, minuten] = tijd.split(":").map(Number);

    const volgendeTijd = new Date();
    volgendeTijd.setHours(uren, minuten + 60, 0, 0);

    const nieuweTijd =
        String(volgendeTijd.getHours()).padStart(2, "0") +
        ":" +
        String(volgendeTijd.getMinutes()).padStart(2, "0");

    document.getElementById("popupTijd").value = nieuweTijd;

    const notitieVeld = document.getElementById("popupUitvalNotitie");

    if (notitieVeld) {
        notitieVeld.value = "";
    }

   const eersteCategorie = categorieen.find(categorie =>
    categorie.actief &&
    categorie.categorie_type === "les"
);

if (eersteCategorie) {
    selecteerPopupCategorie(eersteCategorie.id);
}

    toonMelding("Uitval geregistreerd");

    return;
}
    
    if (type === "categorie" && !isCategorie) {
        toonMelding("Selecteer eerst een categorie.");
        return;
    }

    const isNormaleLes =
        type === "prive" || type === "groep" || isCategorie;

    const standaardTarief = isCategorie
        ? Number(geselecteerdeCategorie.tarief)
        : type === "prive"
        ? priveTarief
        : type === "groep"
        ? groepTarief
        : 0;

    const afwijkendContainer =
        document.getElementById("afwijkendTariefContainer");

    const afwijkendVeld =
        document.getElementById("popupAfwijkendTarief");

    let tarief = standaardTarief;

    if (
    (["prive", "groep"].includes(type) || isCategorie) &&
    afwijkendContainer.style.display !== "none" &&
    afwijkendVeld.value.trim() !== ""
) {
        tarief = Number(afwijkendVeld.value);

        if (!Number.isFinite(tarief) || tarief < 0) {
            toonMelding("Controleer het afwijkende tarief");
            return;
        }
    }

    const vastMoment =
        isNormaleLes &&
        document.getElementById("popupVastMoment").checked;

    const registratieType = isCategorie
    ? geselecteerdeCategorie.naam.trim().toLowerCase() === "privéles"
        ? "prive"
        : geselecteerdeCategorie.naam.trim().toLowerCase() === "groepsles"
        ? "groep"
        : "categorie"
    : type;
    
    const nieuweLes = {
        datum: datum,
        tijdstip: tijd,
        type: registratieType,
        tarief: tarief,
        vast_moment: vastMoment
    };

   if (isCategorie) {
    nieuweLes.categorie_id = geselecteerdeCategorie.id;
    nieuweLes.categorie_naam = geselecteerdeCategorie.naam;
    nieuweLes.btw_percentage = Number(
        geselecteerdeCategorie.btw_percentage
    );
    nieuweLes.telt_mee_seizoen =
        geselecteerdeCategorie.telt_mee_seizoen === true;
} else {
    nieuweLes.telt_mee_seizoen = true;
}

    const opgeslagenLes =
        await voegLesToeAanSupabase(nieuweLes);

    if (!opgeslagenLes) {
        return;
    }

    lessen.push(opgeslagenLes);

    opslaan();
    updateDashboard();

    const [uren, minuten] = tijd.split(":").map(Number);

    const volgendeTijd = new Date();
    volgendeTijd.setHours(uren, minuten + 60, 0, 0);

    const nieuweTijd =
        String(volgendeTijd.getHours()).padStart(2, "0") +
        ":" +
        String(volgendeTijd.getMinutes()).padStart(2, "0");

    document.getElementById("popupTijd").value = nieuweTijd;

    document.getElementById("afwijkendTariefContainer").style.display = "none";
    document.getElementById("popupAfwijkendTarief").value = "";
    document.getElementById("popupVastMoment").checked = true;

    const eersteCategorie = categorieen.find(categorie =>
    categorie.actief &&
    categorie.categorie_type === "les"
);

if (eersteCategorie) {
    selecteerPopupCategorie(eersteCategorie.id);
}

    toonMelding(
        isNormaleLes
            ? "Les toegevoegd"
            : "Afwezigheid geregistreerd"
    );
}

async function registreerActiviteit() {

    const omschrijving =
        document.getElementById("activiteitOmschrijving").value.trim();

    const datum =
        document.getElementById("activiteitDatum").value;

    const starttijd =
        document.getElementById("activiteitStarttijd").value;

    const eindtijd =
        document.getElementById("activiteitEindtijd").value;

    if (!omschrijving || !datum || !starttijd) {
        toonMelding("⚠️ Vul omschrijving, datum en starttijd in");
        return;
    }

    if (eindtijd && eindtijd <= starttijd) {
        toonMelding("⚠️ De eindtijd moet na de starttijd liggen");
        return;
    }

    const activiteit = {
    omschrijving: omschrijving,
    datum: datum,
    starttijd: starttijd,
    eindtijd: eindtijd
};

const opgeslagenActiviteit =
    await voegActiviteitToeAanSupabase(activiteit);

if (!opgeslagenActiviteit) {
    return;
}

activiteiten.push(opgeslagenActiviteit);

opslaanActiviteiten();
updateDashboard();
    
    closePopup();

    toonMelding("✅ Activiteit toegevoegd");
}

function selecteerPopupCategorie(categorieId) {

    const categorie = categorieen.find(
        item => Number(item.id) === Number(categorieId)
    );

if (
    !categorie ||
    !categorie.actief ||
    categorie.categorie_type !== "les"
) {
        console.error("Categorie niet gevonden of niet actief:", categorieId);
        return;
    }

    geselecteerdeCategorie = categorie;
    geselecteerdeUitvalCategorie = null;

    const typeVeld = document.getElementById("popupType");

    if (typeVeld) {
        typeVeld.value = "categorie";
    }

    document.querySelectorAll(".les-type-knop").forEach(knop => {
        knop.classList.remove("actief");
    });

    const knop = document.querySelector(
        `.les-type-knop[data-categorie-id="${categorieId}"]`
    );

    if (knop) {
        knop.classList.add("actief");
    }

    updatePopupTarief();
}

function selecteerPopupUitvalCategorie(categorieId) {

    const categorie = categorieen.find(
        item => Number(item.id) === Number(categorieId)
    );

    if (
        !categorie ||
        !categorie.actief ||
        categorie.categorie_type !== "uitval"
    ) {
        console.error("Uitvalcategorie niet gevonden of niet actief:", categorieId);
        return;
    }

    geselecteerdeUitvalCategorie = categorie;

    geselecteerdeCategorie = null;

    const typeVeld = document.getElementById("popupType");

    if (typeVeld) {
        typeVeld.value = "uitval";
    }

    document.querySelectorAll(".les-type-knop").forEach(knop => {
        knop.classList.remove("actief");
    });

    const knop = document.querySelector(
        `.les-type-knop[data-uitval-categorie-id="${categorieId}"]`
    );

    if (knop) {
        knop.classList.add("actief");
    }

    updatePopupTarief();
}

function selecteerPopupLesType(type) {

    geselecteerdeCategorie = null;
    geselecteerdeUitvalCategorie = null;
    
    const typeVeld = document.getElementById("popupType");

    if (!typeVeld) return;

    typeVeld.value = type;

    // Geselecteerde knop visueel markeren
    document.querySelectorAll(".les-type-knop").forEach(knop => {
        knop.classList.remove("actief");
    });

    const geselecteerdeKnop = document.querySelector(
        `.les-type-knop[onclick="selecteerPopupLesType('${type}')"]`
    );

    if (geselecteerdeKnop) {
        geselecteerdeKnop.classList.add("actief");
    }

    updatePopupTarief();
}

function updatePopupTarief() {

    const typeVeld = document.getElementById("popupType");

    if (!typeVeld) return;

    const type = typeVeld.value;

    const vastMomentContainer =
        document.getElementById("popupVastMomentContainer");

    const tariefContainer =
        document.getElementById("popupTariefContainer");

    const uitvalNotitieContainer =
    document.getElementById("popupUitvalNotitieContainer");

    const afwijkendContainer =
        document.getElementById("afwijkendTariefContainer");

    const afwijkendKnop =
        document.querySelector(".afwijkend-tarief-knop");

    const afwijkendBedrag =
        document.getElementById("afwijkendTariefBedrag");

    const afwijkendVeld =
        document.getElementById("popupAfwijkendTarief");

    const isNormaleLes =
        ["prive", "groep"].includes(type);

    const isCategorie =
        type === "categorie" &&
        geselecteerdeCategorie !== null;

    const isUitvalCategorie =
        type === "uitval" &&
        geselecteerdeUitvalCategorie !== null;

    if (uitvalNotitieContainer) {
    uitvalNotitieContainer.style.display =
        isUitvalCategorie ? "block" : "none";
}

    // Vast lesmoment bij betaalde lessen
    vastMomentContainer.style.display =
        (isNormaleLes || isCategorie) ? "block" : "none";

    // Tariefinstellingen bij betaalde lessen
    tariefContainer.style.display =
        (isNormaleLes || isCategorie) ? "block" : "none";

    afwijkendContainer.style.display = "none";

    if (afwijkendKnop) {
    afwijkendKnop.style.display =
        (isNormaleLes || isCategorie) ? "inline-flex" : "none";
}

    if (afwijkendBedrag) {
        afwijkendBedrag.textContent = "";
    }

    if (afwijkendVeld) {
        afwijkendVeld.value = "";
    }
}

function toggleAfwijkendTarief() {

    const container =
        document.getElementById("afwijkendTariefContainer");

    const veld =
        document.getElementById("popupAfwijkendTarief");

    const zichtbaar = container.style.display !== "none";

    container.style.display = zichtbaar ? "none" : "block";

    if (zichtbaar) {
        veld.value = "";
        updateAfwijkendPreview();
    } else {
        veld.focus();
    }
}


function updateAfwijkendPreview() {
    const veld = document.getElementById("popupAfwijkendTarief");
    const type = document.getElementById("popupType").value;

    const afwijkendBedragElement =
        document.getElementById("afwijkendTariefBedrag");

    const ingevuld = veld.value.trim() !== "";
    const bedrag = Number(veld.value);

    if (!ingevuld) {
        afwijkendBedragElement.textContent = "";
        return;
    }

    if (!Number.isFinite(bedrag) || bedrag < 0) {
        afwijkendBedragElement.textContent = "Ongeldig bedrag";
        return;
    }

    const isBetaaldeCategorie =
    type === "categorie" &&
    geselecteerdeCategorie !== null;

if (
    !["prive", "groep"].includes(type) &&
    !isBetaaldeCategorie
) {
    afwijkendBedragElement.textContent = "";
    return;
}

    afwijkendBedragElement.textContent = euro(bedrag);
}

// Sluit het zwevende actiemenu bij een tik erbuiten
document.addEventListener("click", function(event) {

    const menu = document.getElementById("fabMenu");
    const knop = document.getElementById("fab");
    const popup = document.getElementById("fabSubMenu");
    const overlay = document.getElementById("overlay");

    if (
        menu.classList.contains("open") &&
        !menu.contains(event.target) &&
        !knop.contains(event.target) &&
        !popup.contains(event.target) &&
        !overlay.contains(event.target)
    ) {
        event.preventDefault();
        event.stopPropagation();

        menu.classList.remove("open");
        knop.textContent = "+";
    }

}, true);

// ===============================
// SWIPE NAVIGATIE KALENDER
// ===============================

document.addEventListener("DOMContentLoaded", function () {

    // Swipe uitschakelen op mobiele schermen
    if (window.matchMedia("(max-width: 768px)").matches) return;

    const kalender = document.getElementById("kalenderInhoud");

    if (!kalender) return;

    let startX = 0;
    let startY = 0;

    kalender.addEventListener("touchstart", function (event) {

        startX = event.changedTouches[0].screenX;
        startY = event.changedTouches[0].screenY;

    }, { passive: true });

    kalender.addEventListener("touchend", function (event) {

        const eindX = event.changedTouches[0].screenX;
        const eindY = event.changedTouches[0].screenY;

        const verschilX = eindX - startX;
        const verschilY = eindY - startY;

        if (Math.abs(verschilX) < 70) return;
        if (Math.abs(verschilX) < Math.abs(verschilY) * 1.3) return;

        if (verschilX < 0) {
            veranderKalenderMaand(1);
        } else {
            veranderKalenderMaand(-1);
        }

    }, { passive: true });

});

// Financiële bedragen verbergen of tonen

function pasFinancieelBlurToe() {

    const financieel = document.getElementById("scherm-financien");
    const knop = document.getElementById("toggleFinancieelBlur");

    if (!financieel || !knop) return;

    const verborgen =
        localStorage.getItem("financieelBedragenVerborgen") === "true";

    financieel.classList.toggle("bedragen-verbergen", verborgen);

    knop.textContent = verborgen ? "◎" : "◉";

    knop.setAttribute(
        "aria-label",
        verborgen ? "Bedragen tonen" : "Bedragen verbergen"
    );
}


function toggleFinancieelBlur() {

    const financieel = document.getElementById("scherm-financien");
    const knop = document.getElementById("toggleFinancieelBlur");

    if (!financieel || !knop) return;

    const verborgen = financieel.classList.toggle("bedragen-verbergen");

    localStorage.setItem(
        "financieelBedragenVerborgen",
        verborgen ? "true" : "false"
    );

    knop.textContent = verborgen ? "◎" : "◉";

    knop.setAttribute(
        "aria-label",
        verborgen ? "Bedragen tonen" : "Bedragen verbergen"
    );
}


// Laatste voorkeur direct herstellen bij het laden
pasFinancieelBlurToe();

function bewerkAppNaam() {
    // Voorkom dat er meerdere vensters tegelijk verschijnen
    if (document.getElementById("appNaamOverlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "appNaamOverlay";
    overlay.className = "app-naam-overlay";

    overlay.innerHTML = `
        <div class="app-naam-popup">
            <div class="app-naam-popup-kop">
                <h3>Naam aanpassen</h3>
                <button type="button" class="app-naam-sluiten"
                    aria-label="Sluiten">&times;</button>
            </div>

            <p>Geef je administratie een herkenbare naam.</p>

            <label for="nieuweAppNaam">Naam van je administratie</label>
            <input
                type="text"
                id="nieuweAppNaam"
                maxlength="40"
                value="${appNaam.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}"
                autocomplete="off"
            >

            <div class="app-naam-acties">
                <button type="button" class="app-naam-annuleren">
                    Annuleren
                </button>
                <button type="button" class="app-naam-opslaan">
                    Opslaan
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const invoer = document.getElementById("nieuweAppNaam");

    function sluiten() {
        overlay.remove();
    }
 
    async function opslaanNaam() {
    const nieuweNaam = invoer.value.trim();

    if (!nieuweNaam) {
        alert("De naam mag niet leeg zijn.");
        invoer.focus();
        return;
    }

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        toonMelding("Je moet ingelogd zijn.");
        return;
    }

        if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De appnaam kon niet worden opgeslagen.");
    return;
}

    const { error } = await supabaseClient
        .from("Instellingen")
        .upsert({
            user_id: user.id,
            prive_tarief: priveTarief,
            groep_tarief: groepTarief,
            btw_percentage: btwPercentage,
            seizoen_weken: seizoenWeken,
            app_naam: nieuweNaam
        }, {
            onConflict: "user_id"
        });

    if (error) {
        console.error("Appnaam opslaan mislukt:", error);
        toonMelding("Appnaam opslaan mislukt.");
        return;
    }

   appNaam = nieuweNaam;
localStorage.setItem("appNaam", appNaam);

document.getElementById("appNaamTitel").textContent = appNaam;
document.title = appNaam;

    sluiten();
    toonMelding("Naam opgeslagen.");
}

    overlay.querySelector(".app-naam-sluiten")
        .addEventListener("click", sluiten);

    overlay.querySelector(".app-naam-annuleren")
        .addEventListener("click", sluiten);

    overlay.querySelector(".app-naam-opslaan")
        .addEventListener("click", opslaanNaam);

    overlay.addEventListener("click", function(event) {
        if (event.target === overlay) sluiten();
    });

    invoer.addEventListener("keydown", function(event) {
        if (event.key === "Enter") opslaanNaam();
        if (event.key === "Escape") sluiten();
    });

    invoer.focus();
    invoer.select();
}


function openOnboardingUitleg(onderdeel) {

    if (document.getElementById("onboardingUitlegOverlay")) return;

    const uitleg = {
        financien: {
            scherm: "financien",
            titel: "Financieel overzicht",
            tekst: `
                <p>Op deze pagina krijg je inzicht in de financiële resultaten van je tennislessen.</p>
                <p>Je kunt hier onder andere je inkomsten, btw en financiële totalen bekijken.</p>
            `
        },
        
kalender: {
    scherm: "dashboard",
    titel: "Kalender en planning",
    tekst: `
        <p>De kalender is het centrale overzicht van je lessen en activiteiten.</p>

        <p><strong>Lessen en vaste lesmomenten</strong><br>
        Bekijk geregistreerde lessen, bewerk gegevens en beheer vaste lesmomenten.</p>

        <p><strong>Activiteiten</strong><br>
        Voeg activiteiten toe, pas ze aan of verwijder ze.</p>

        <p><strong>Notities</strong><br>
        Voeg opmerkingen toe aan lessen, bijvoorbeeld over afspraken of bijzonderheden.</p>

        <p><strong>Beheer</strong><br>
        Bewerk of verwijder lessen en activiteiten wanneer je planning verandert.</p>
    `
}
    };

    const info = uitleg[onderdeel];
    if (!info) return;

    navigeerNaar(info.scherm);

    if (onderdeel === "kalender") {
        const kalender = document.getElementById("kalenderInhoud");

        if (kalender) {
            kalender.closest(".card")?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }
    }

    const overlay = document.createElement("div");
    overlay.id = "onboardingUitlegOverlay";
    overlay.className = "app-naam-overlay";

    overlay.innerHTML = `
        <div class="app-naam-popup">
            <div class="app-naam-popup-kop">
                <h3>${info.titel}</h3>
                <button type="button"
                    class="onboarding-uitleg-sluiten"
                    aria-label="Sluiten">
                    &times;
                </button>
            </div>

            ${info.tekst}

            <div class="app-naam-acties">
                <button type="button"
                    class="onboarding-uitleg-begrijp">
                    Begrepen
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    function sluiten() {
        overlay.remove();
    }

    overlay.querySelector(".onboarding-uitleg-sluiten")
        .addEventListener("click", sluiten);

    overlay.querySelector(".onboarding-uitleg-begrijp")
        .addEventListener("click", sluiten);

    overlay.addEventListener("click", function(event) {
        if (event.target === overlay) sluiten();
    });
}

// INSTELLINGEN - INTERNE NAVIGATIE

function openInstellingenOnderdeel(onderdeel) {

    const schermen = {
    tarieven: "scherm-instellingen-tarieven",
    seizoendoel: "scherm-instellingen-seizoendoel",
    account: "scherm-instellingen-account",
    categorieen: "scherm-instellingen-categorieen"
};
    const doelId = schermen[onderdeel];

    if (!doelId) {
        console.error("Onbekend instellingenonderdeel:", onderdeel);
        return;
    }

    document.querySelectorAll(".app-scherm").forEach(scherm => {
        scherm.classList.remove("actief");
    });

    document.getElementById(doelId).classList.add("actief");

    document.querySelectorAll(".nav-item").forEach(knop => {
        knop.classList.remove("actief");
    });

    document.querySelector(
        '.nav-item[data-scherm="instellingen"]'
    ).classList.add("actief");

    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;

   if (onderdeel === "categorieen") {
    toonCategorieenBeheer();
}

if (onderdeel === "account") {
    laadAccountGegevens();
}
}

async function laadAccountGegevens() {
    const user = huidigeGebruiker;
    const emailElement = document.getElementById("accountEmail");

    if (!user) {
        console.error("Geen ingelogde gebruiker beschikbaar.");
        emailElement.textContent = "Niet beschikbaar";
        return;
    }

    emailElement.textContent = user.email || "Geen e-mailadres bekend";
}

function openInstellingenOverzicht() {

    document.querySelectorAll(".app-scherm").forEach(scherm => {
        scherm.classList.remove("actief");
    });

    document.getElementById("scherm-instellingen")
        .classList.add("actief");

    document.querySelectorAll(".nav-item").forEach(knop => {
        knop.classList.remove("actief");
    });

    document.querySelector(
        '.nav-item[data-scherm="instellingen"]'
    ).classList.add("actief");

    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
}

// ================================
// SWIPE TERUG BIJ INSTELLINGEN
// ================================

(function () {

    let startX = 0;
    let startY = 0;
    let swipeActief = false;

    const swipeDrempel = 80;
    const randBreedte = 35;

    document.addEventListener("touchstart", function (event) {

        const detailScherm = document.querySelector(
            "#scherm-instellingen-tarieven.actief, " +
            "#scherm-instellingen-seizoendoel.actief, " +
            "#scherm-instellingen-account.actief, " +
            "#scherm-instellingen-categorieen.actief"
        );

        if (!detailScherm || event.touches.length !== 1) {
            swipeActief = false;
            return;
        }

        startX = event.touches[0].clientX;
        startY = event.touches[0].clientY;

        swipeActief = startX <= randBreedte;

    }, { passive: true });


    document.addEventListener("touchend", function (event) {

        if (!swipeActief || event.changedTouches.length !== 1) {
            swipeActief = false;
            return;
        }

        const eindX = event.changedTouches[0].clientX;
        const eindY = event.changedTouches[0].clientY;

        const verschilX = eindX - startX;
        const verschilY = Math.abs(eindY - startY);

        if (
            verschilX >= swipeDrempel &&
            verschilY < 70
        ) {
            openInstellingenOverzicht();
        }

        swipeActief = false;

    }, { passive: true });

})();

function navigeerNaar(scherm) {

    document.querySelectorAll(".app-scherm").forEach(element => {
        element.classList.remove("actief");
    });

    document.querySelectorAll(".nav-item").forEach(element => {
        element.classList.remove("actief");
    });

    const doelScherm = document.getElementById(`scherm-${scherm}`);
    const doelKnop = document.querySelector(
        `.nav-item[data-scherm="${scherm}"]`
    );

    if (!doelScherm || !doelKnop) return;

    doelScherm.classList.add("actief");
    doelKnop.classList.add("actief");

    window.scrollTo(0, 0);
document.documentElement.scrollTop = 0;
document.body.scrollTop = 0;
}

function openAdministratiebeheer() {

    // Alle schermen verbergen
    document.querySelectorAll(".app-scherm").forEach(element => {
        element.classList.remove("actief");
    });

    // Nieuwe pagina tonen
    document.getElementById("scherm-administratiebeheer")
        .classList.add("actief");

    // Instellingen actief houden in de onderste navigatie
    document.querySelectorAll(".nav-item").forEach(element => {
        element.classList.remove("actief");
    });

    document.querySelector(
        '.nav-item[data-scherm="instellingen"]'
    ).classList.add("actief");

    // Bovenaan de pagina beginnen
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;

    laadAdministratieOverzicht();
}


async function laadAdministratieOverzicht() {

    const user = huidigeGebruiker;

    if (!user) {
        console.error("Geen ingelogde gebruiker beschikbaar.");
        return;
    }

    const [lessenResultaat, seizoenenResultaat, activiteitenResultaat] =
        await Promise.all([

            supabaseClient
                .from("Lessen")
                .select("*", { count: "exact", head: true })
                .eq("user_id", user.id),

            supabaseClient
                .from("Seizoenen")
                .select("*", { count: "exact", head: true })
                .eq("user_id", user.id),

            supabaseClient
                .from("Activiteiten")
                .select("*", { count: "exact", head: true })
                .eq("user_id", user.id)

        ]);

    if (
        lessenResultaat.error ||
        seizoenenResultaat.error ||
        activiteitenResultaat.error
    ) {
        console.error(
            "Administratieoverzicht laden mislukt:",
            lessenResultaat.error,
            seizoenenResultaat.error,
            activiteitenResultaat.error
        );

        return;
    }

    const aantalLessen = lessenResultaat.count ?? 0;
    const aantalSeizoenen = seizoenenResultaat.count ?? 0;
    const aantalActiviteiten = activiteitenResultaat.count ?? 0;

    document.getElementById("beheerTotaalLessen").textContent =
        aantalLessen;

    document.getElementById("beheerTotaalSeizoenen").textContent =
        aantalSeizoenen;

    document.getElementById("beheerAantalLessen").textContent =
        aantalLessen;

    document.getElementById("beheerAantalSeizoenen").textContent =
        aantalSeizoenen;

    document.getElementById("beheerAantalActiviteiten").textContent =
        aantalActiviteiten;
}

async function resetAdministratie() {

    const bevestiging = confirm(
        "Weet je zeker dat je de volledige administratie wilt verwijderen? " +
        "Dit verwijdert alle lessen, activiteiten, seizoenen en instellingen."
    );

    if (!bevestiging) return;

    const extraBevestiging = prompt(
        "Typ RESET om definitief door te gaan."
    );

    if (extraBevestiging !== "RESET") {
        toonMelding("Reset geannuleerd.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De administratie kon niet worden gereset.");
    return;
    }

    const knop = document.getElementById("beheerResetKnop");
    knop.disabled = true;

    const { data, error } = await supabaseClient.rpc(
        "reset_mijn_administratie"
    );

    if (error) {
        console.error("Administratie resetten mislukt:", error);
        toonMelding("Reset mislukt. Je gegevens zijn niet bewust verwijderd.");
        knop.disabled = false;
        return;
    }

    console.log("Administratie gereset:", data);

    alert("Je administratie is succesvol gereset.");

    window.location.reload();
}

async function laadActiefSeizoenUitSupabase(user = huidigeGebruiker) {

    if (!user) {
        console.error("Geen ingelogde gebruiker beschikbaar.");
        return false;
    }

    const { data, error } = await supabaseClient
        .from("Seizoenen")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "actief")
        .maybeSingle();

    if (error) {
        console.error("Actief seizoen ophalen mislukt:", error);
        return false;
    }

    if (!data) {
        actiefSeizoen = null;
        toonHuidigSeizoen();
        return true;
    }

    actiefSeizoen = data;

    priveTarief = Number(data.prive_tarief);
    groepTarief = Number(data.groep_tarief);
    btwPercentage = Number(data.btw_percentage);
    seizoenWeken = Number(data.seizoen_weken);

    document.getElementById("seizoenWeken").value = seizoenWeken;

    toonHuidigSeizoen();

    return true;
}

function toonHuidigSeizoen() {

    const container = document.getElementById("huidigSeizoenKaart");

    if (!container) return;

    if (!actiefSeizoen) {
        container.innerHTML = `
            <p>Er is momenteel geen actief seizoen.</p>
        `;
        return;
    }

    const startDatum = new Date(actiefSeizoen.startdatum + "T12:00:00")
        .toLocaleDateString("nl-NL");

    const eindDatum = actiefSeizoen.einddatum
        ? new Date(actiefSeizoen.einddatum + "T12:00:00")
            .toLocaleDateString("nl-NL")
        : "Geen einddatum";

    const aantalWeken = Number(actiefSeizoen.seizoen_weken) || 0;

    const aantalMomenten = Array.isArray(actiefSeizoen.rooster)
        ? actiefSeizoen.rooster.length
        : 0;

    container.innerHTML = `
        <div class="huidig-seizoen-info">

            <div class="huidig-seizoen-status">
                <span class="seizoen-status-punt"></span>
                Actief seizoen
            </div>

            <h3>${esc(actiefSeizoen.naam)}</h3>

            <p class="huidig-seizoen-periode">
                ${startDatum} – ${eindDatum}
            </p>

            <button
                type="button"
                class="annuleer-seizoen-knop"
                onclick="toonEinddatumWijzigen()">
                Einddatum wijzigen
            </button>

            <div id="einddatumWijzigenFormulier" style="display:none;">

                <label for="nieuweSeizoenEinddatum">
                    Nieuwe einddatum
                </label>

                <input
                    type="date"
                    id="nieuweSeizoenEinddatum"
                    value="${esc(actiefSeizoen.einddatum || "")}"
                    min="${esc(actiefSeizoen.startdatum)}">

                <div class="nieuw-seizoen-acties">

                    <button
                        type="button"
                        onclick="toonHuidigSeizoen()">
                        Annuleren
                    </button>

                    <button
                        type="button"
                        onclick="slaNieuweSeizoenEinddatumOp()">
                        Opslaan
                    </button>

                </div>

            </div>

            <div class="seizoen-details">

                <div class="seizoen-detail-item">
                    <strong>${aantalWeken}</strong>
                    <span>Lesweken</span>
                </div>

                <div class="seizoen-detail-item">
                    <strong>${aantalMomenten}</strong>
                    <span>Roostermomenten</span>
                </div>

                <div class="seizoen-detail-item">
                    <strong>${aantalWeken * aantalMomenten}</strong>
                    <span>Doellessen</span>
                </div>

            </div>
        </div>
    `;
}


function toonEinddatumWijzigen() {

    const formulier = document.getElementById(
        "einddatumWijzigenFormulier"
    );

    if (formulier) {
        formulier.style.display = "block";
    }
}


async function slaNieuweSeizoenEinddatumOp() {

    if (!actiefSeizoen?.id) {
        toonMelding("Geen actief seizoen gevonden.");
        return;
    }

    const invoer = document.getElementById(
        "nieuweSeizoenEinddatum"
    );

    const nieuweEinddatum = invoer.value;

    if (!nieuweEinddatum) {
        toonMelding("Vul een nieuwe einddatum in.");
        return;
    }

    if (nieuweEinddatum <= actiefSeizoen.startdatum) {
        toonMelding("De einddatum moet na de startdatum liggen.");
        return;
    }

    const knop = document.querySelector(
        "#einddatumWijzigenFormulier button:last-child"
    );

    if (knop) {
        knop.disabled = true;
        knop.textContent = "Opslaan...";
    }

    const { data, error } = await supabaseClient.rpc(
        "wijzig_seizoen_einddatum",
        {
            p_seizoen_id: actiefSeizoen.id,
            p_nieuwe_einddatum: nieuweEinddatum
        }
    );

    if (error) {

        console.error("Einddatum wijzigen mislukt:", error);

        toonMelding(
            error.message.includes("overlap")
                ? "Deze einddatum veroorzaakt overlap met een ander seizoen."
                : error.message
        );

        if (knop) {
            knop.disabled = false;
            knop.textContent = "Opslaan";
        }

        return;
    }

    // Actuele gegevens opnieuw ophalen
    await laadActiefSeizoenUitSupabase();
    await laadEerdereSeizoenen();

    updateDashboard();

    toonMelding("Einddatum succesvol aangepast.");

    console.log("Einddatum gewijzigd:", data);
}

async function laadEerdereSeizoenen() {

    const geplandeContainer =
        document.getElementById("geplandeSeizoenenLijst");

    const afgeslotenContainer =
        document.getElementById("eerdereSeizoenenLijst");

   if (!geplandeContainer || !afgeslotenContainer) {
    console.error("Seizoencontainers niet gevonden.");
    return false;
}

    const user = huidigeGebruiker;

if (!user) {
    geplandeContainer.innerHTML = "<p>Je bent niet ingelogd.</p>";
    afgeslotenContainer.innerHTML = "";
    return false;
}

    const { data, error } = await supabaseClient
        .from("Seizoenen")
        .select("*")
        .eq("user_id", user.id)
        .in("status", ["gepland", "afgesloten"])
        .order("startdatum", { ascending: false });

    if (error) {
        console.error("Seizoenen ophalen mislukt:", error);
        geplandeContainer.innerHTML = "<p>Seizoenen konden niet worden geladen.</p>";
        afgeslotenContainer.innerHTML = "";
        return false;
    }

    alleSeizoenen = [
    ...(actiefSeizoen ? [actiefSeizoen] : []),
    ...(data || [])
];

vulFinancieelSeizoenKeuze();
vulVoortgangSeizoenKeuze();

    const geplandeSeizoenen =
        (data || []).filter(s => s.status === "gepland");

    const afgeslotenSeizoenen =
        (data || []).filter(s => s.status === "afgesloten");

function maakSeizoenKaart(seizoen) {

    const datumWeergeven = datum => {
        if (!datum) return "Onbekend";

        return new Date(datum + "T12:00:00")
            .toLocaleDateString("nl-NL", {
                day: "numeric",
                month: "short",
                year: "numeric"
            });
    };

    const start = datumWeergeven(seizoen.startdatum);
    const einde = datumWeergeven(seizoen.einddatum);

    const weken = Number(seizoen.seizoen_weken) || 0;

    const momenten = Array.isArray(seizoen.rooster)
        ? seizoen.rooster.length
        : 0;

    const doel = weken * momenten;

    const status = seizoen.status === "gepland"
        ? "Gepland"
        : "Afgesloten";

    return `
        <div class="eerder-seizoen-item">

            <div class="eerder-seizoen-kop">

                <div class="eerder-seizoen-icoon">
                    <svg viewBox="0 0 24 24" fill="none"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linecap="round"
                        stroke-linejoin="round">
                        <rect x="3" y="7" width="18" height="14" rx="2"/>
                        <path d="M7 3v8M17 3v8M3 12h18"/>
                    </svg>
                </div>

                <div class="eerder-seizoen-naamblok">
                    <h3>${esc(seizoen.naam)}</h3>
                    <p>${start} – ${einde}</p>
                </div>

                <span class="eerder-seizoen-status">
                    ${status}
                </span>

            </div>

            <div class="eerder-seizoen-statistieken">

                <div class="eerder-seizoen-stat">
                    <strong>${weken}</strong>
                    <span>Lesweken</span>
                </div>

                <div class="eerder-seizoen-stat">
                    <strong>${momenten}</strong>
                    <span>Roostermomenten</span>
                </div>

                <div class="eerder-seizoen-stat">
                    <strong>${doel}</strong>
                    <span>Doellessen</span>
                </div>

            </div>

            ${seizoen.status === "gepland" ? `
                <button
                    type="button"
                    class="annuleer-seizoen-knop"
                    onclick="annuleerGeplandSeizoen(${seizoen.id})">
                    Seizoen annuleren
                </button>
            ` : ""}

        </div>
    `;
}

    geplandeContainer.innerHTML = geplandeSeizoenen.length
        ? `<div class="eerdere-seizoenen-lijst">
            ${geplandeSeizoenen.map(maakSeizoenKaart).join("")}
           </div>`
        : "<p>Er zijn momenteel geen geplande seizoenen.</p>";

    afgeslotenContainer.innerHTML = afgeslotenSeizoenen.length
        ? `<div class="eerdere-seizoenen-lijst">
            ${afgeslotenSeizoenen.map(maakSeizoenKaart).join("")}
           </div>`
        : "<p>Nog geen afgesloten seizoenen.</p>";

     return true;
}

async function slaRoosterSeizoenOp(seizoenId) {

    if (!navigator.onLine) {
    console.error("Geen internetverbinding. Seizoensrooster niet opgeslagen.");
    return false;
}
    
    if (!seizoenId) {
        console.error("Geen seizoen-ID opgegeven.");
        return false;
    }

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        console.error("Gebruiker niet ingelogd:", userError);
        return false;
    }

    // Historische roostermomenten ophalen
    const { data: seizoen, error: seizoenError } =
        await supabaseClient
            .from("Seizoenen")
            .select("historisch_rooster")
            .eq("id", seizoenId)
            .eq("user_id", user.id)
            .single();

    if (seizoenError) {
        console.error("Historisch rooster ophalen mislukt:", seizoenError);
        return false;
    }

    const vasteMomenten = new Map();

    const dagNamen = [
        "sunday",
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday"
    ];

    // Historische momenten altijd behouden
    const historischRooster = Array.isArray(seizoen.historisch_rooster)
        ? seizoen.historisch_rooster
        : [];

    historischRooster.forEach(moment => {
        if (!moment.dag || !moment.tijdstip) return;

        const sleutel = `${moment.dag}|${moment.tijdstip}`;

        vasteMomenten.set(sleutel, {
            dag: moment.dag,
            tijdstip: moment.tijdstip
        });
    });

    // Alle bestaande lessen van dit seizoen ophalen
    const { data: seizoenLessen, error: lessenError } =
        await supabaseClient
            .from("Lessen")
            .select("datum, tijdstip, type, vast_moment, categorie_id, telt_mee_seizoen")
            .eq("user_id", user.id)
            .eq("seizoen_id", seizoenId);

    if (lessenError) {
        console.error("Lessen ophalen voor rooster mislukt:", lessenError);
        return false;
    }

    // Alleen bestaande vaste lessen toevoegen
    seizoenLessen.forEach(les => {

       const teltMeeSeizoen = les.telt_mee_seizoen === true;

if (
    les.vast_moment !== true ||
    !teltMeeSeizoen ||
    !les.datum ||
    !les.tijdstip
) {
    return;
}

        const datum = new Date(les.datum + "T12:00:00");

        if (Number.isNaN(datum.getTime())) return;

        const dag = dagNamen[datum.getDay()];
        const sleutel = `${dag}|${les.tijdstip}`;

        vasteMomenten.set(sleutel, {
            dag: dag,
            tijdstip: les.tijdstip
        });
    });

    // Actuele rooster samenstellen
    const rooster = [...vasteMomenten.values()].sort((a, b) => {

        const dagVolgorde =
            dagNamen.indexOf(a.dag) -
            dagNamen.indexOf(b.dag);

        return dagVolgorde !== 0
            ? dagVolgorde
            : a.tijdstip.localeCompare(b.tijdstip);
    });

    // Actuele rooster opslaan
    const { error: updateError } = await supabaseClient
        .from("Seizoenen")
        .update({
            rooster: rooster
        })
        .eq("id", seizoenId)
        .eq("user_id", user.id);

    if (updateError) {
        console.error("Seizoensrooster opslaan mislukt:", updateError);
        return false;
    }

   // Rooster ook lokaal bijwerken voor eerdere seizoenen
const seizoenInLijst = alleSeizoenen.find(
    seizoen => Number(seizoen.id) === Number(seizoenId)
);

if (seizoenInLijst) {
    seizoenInLijst.rooster = rooster;
}

// Actief seizoen bijwerken
if (
    actiefSeizoen &&
    Number(actiefSeizoen.id) === Number(seizoenId)
) {
    actiefSeizoen.rooster = rooster;
    toonHuidigSeizoen();
}

updateDashboard();
    console.log("Seizoensrooster bijgewerkt:", rooster);

    return true;
}


async function laadLessenUitSupabase(user = huidigeGebruiker) {

    if (!user) {
        console.error("Geen ingelogde gebruiker beschikbaar.");
        return false;
    }

    const alleOpgehaaldeLessen = [];
    const batchGrootte = 1000;
    let start = 0;

    while (true) {

        const { data, error } = await supabaseClient
            .from("Lessen")
            .select("*")
            .eq("user_id", user.id)
            .order("id", { ascending: true })
            .range(start, start + batchGrootte - 1);

        if (error) {
            console.error("Lessen ophalen mislukt:", error);
            return false;
        }

        alleOpgehaaldeLessen.push(...(data || []));

        if (!data || data.length < batchGrootte) {
            break;
        }

        start += batchGrootte;
    }

    lessen = alleOpgehaaldeLessen;

    console.log("Totaal lessen opgehaald:", lessen.length);
    return true;
}

async function voegLesToeAanSupabase(les) {

    if (!navigator.onLine) {
        toonMelding("Geen internetverbinding. De les kon niet worden opgeslagen.");
        return null;
    }

    const user = huidigeGebruiker;

    if (!user) {
        console.error("Geen ingelogde gebruiker beschikbaar.");
        toonMelding("Je moet opnieuw inloggen.");
        return null;
    }
    
    if (!les.datum) {
        toonMelding("Geen geldige lesdatum.");
        return null;
    }

    // Actieve en geplande seizoenen ophalen
    const { data: seizoenen, error: seizoenError } =
        await supabaseClient
            .from("Seizoenen")
            .select("id, naam, startdatum, einddatum, status, btw_percentage")
            .eq("user_id", user.id)
           .in("status", ["actief", "gepland", "afgesloten"]);

    if (seizoenError) {
        console.error("Seizoenen ophalen mislukt:", seizoenError);
        toonMelding("Geen internetverbinding. De les kon niet worden opgeslagen.");
        return null;
    }

    // Seizoen zoeken dat bij de lesdatum hoort
    const passendeSeizoenen = (seizoenen || [])
        .filter(seizoen =>
            seizoen.startdatum <= les.datum &&
            (!seizoen.einddatum || seizoen.einddatum >= les.datum)
        )
        .sort((a, b) =>
            b.startdatum.localeCompare(a.startdatum)
        );

    // Bij overlappende periodes krijgt het seizoen met
    // de meest recente startdatum voorrang.
    const gekozenSeizoen =
        passendeSeizoenen[0] || actiefSeizoen;
    
    if (gekozenSeizoen?.status === "afgesloten") {

    const bevestiging = confirm(
        `Dit seizoen (${gekozenSeizoen.naam}) is afgesloten.\n\nWil je toch een les toevoegen aan dit seizoen?`
    );

    if (!bevestiging) {
        return null;
    }
}

    if (!gekozenSeizoen?.id) {
        console.error("Geen passend seizoen gevonden voor:", les.datum);
        toonMelding("Geen passend seizoen gevonden voor deze datum.");
        return null;
    }

    const { data, error } = await supabaseClient
        .from("Lessen")
        .insert([{
            ...les,
            user_id: user.id,
            seizoen_id: gekozenSeizoen.id,
           btw_percentage: les.btw_percentage ?? gekozenSeizoen.btw_percentage
        }])
        .select()
        .single();

    if (error) {
        console.error("Supabase fout:", error);
        toonMelding("Opslaan mislukt");
        return null;
    }

    // Rooster bijwerken van het seizoen waaraan de les gekoppeld is
const teltMeeSeizoen = les.telt_mee_seizoen === true;

if (les.vast_moment === true && teltMeeSeizoen) {

    const roosterOpgeslagen = await slaRoosterSeizoenOp(
        gekozenSeizoen.id
    );

    if (!roosterOpgeslagen) {
        console.error("Seizoensrooster bijwerken mislukt.");
        toonMelding(
            "Les opgeslagen, maar het rooster bijwerken is mislukt."
        );
    }
}

    return data;
}


async function updateLesInSupabase(les) {

    if (!navigator.onLine) {
        return false;
    }

    const user = huidigeGebruiker;

    if (!user || !les?.id) {
        console.error("Les bijwerken: gebruiker of les ontbreekt.");
        return false;
    }

    const wijzigingen = {
        datum: les.datum,
        tijdstip: les.tijdstip,
        type: les.type,
        tarief: les.tarief,
        notitie: les.notitie || "",
        vast_moment: les.vast_moment,
        categorie_id: les.categorie_id ?? null,
        categorie_naam: les.categorie_naam ?? null,
        btw_percentage: les.btw_percentage ?? null,
        telt_mee_seizoen: les.telt_mee_seizoen === true
    };

    const { error } = await supabaseClient
        .from("Lessen")
        .update(wijzigingen)
        .eq("id", les.id)
        .eq("user_id", user.id);

    if (error) {
        console.error("Les bijwerken mislukt:", error);
        return false;
    }

    return true;
}

async function verwijderLesUitSupabase(id) {
    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        console.error("Gebruiker niet ingelogd:", userError);
        return false;
    }

    const { error } = await supabaseClient
        .from("Lessen")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

    if (error) {
        console.error("Les verwijderen mislukt:", error);
        return false;
    }

    return true;
}

async function laadActiviteitenUitSupabase(user = huidigeGebruiker) {

    if (!user) {
        console.error("Geen ingelogde gebruiker beschikbaar.");
        return false;
    }

    const { data, error } = await supabaseClient
        .from("Activiteiten")
        .select("*")
        .eq("user_id", user.id);

    if (error) {
        console.error("Activiteiten ophalen mislukt:", error);
        return false;
    }

      activiteiten = data || [];

    return true;
}


async function voegActiviteitToeAanSupabase(activiteit) {

    if (!navigator.onLine) {
        toonMelding("Geen internetverbinding. De activiteit kon niet worden opgeslagen.");
        return null;
    }

    const user = huidigeGebruiker;

    if (!user) {
        console.error("Geen ingelogde gebruiker beschikbaar.");
        toonMelding("Je moet opnieuw inloggen.");
        return null;
    }

    const { data, error } = await supabaseClient
        .from("Activiteiten")
        .insert([{
            ...activiteit,
            user_id: user.id
        }])
        .select()
        .single();

    if (error) {
        console.error("Activiteit opslaan mislukt:", error);
        toonMelding("Geen internetverbinding. De activiteit kon niet worden opgeslagen.");
        return null;
    }

    return data;
}

async function verwijderActiviteitUitSupabase(id) {
    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        console.error("Gebruiker niet ingelogd:", userError);
        return false;
    }

    const { error } = await supabaseClient
        .from("Activiteiten")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

    if (error) {
        console.error("Activiteit verwijderen mislukt:", error);
        return false;
    }

    return true;
}

async function updateActiviteitInSupabase(activiteit) {
    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        console.error("Gebruiker niet ingelogd:", userError);
        return false;
    }

    const { error } = await supabaseClient
        .from("Activiteiten")
        .update({
            omschrijving: activiteit.omschrijving,
            datum: activiteit.datum,
            starttijd: activiteit.starttijd,
            eindtijd: activiteit.eindtijd
        })
        .eq("id", activiteit.id)
        .eq("user_id", user.id);

    if (error) {
        console.error("Activiteit bijwerken mislukt:", error);
        return false;
    }

    return true;
}

function toonRegistratie() {
    document.getElementById("loginFormulier").style.display = "none";
    document.getElementById("registratieFormulier").style.display = "block";
    document.getElementById("authMelding").textContent = "";
}

function toonLogin() {
    document.getElementById("registratieFormulier").style.display = "none";
    document.getElementById("loginFormulier").style.display = "block";
    document.getElementById("authMelding").textContent = "";
}

async function registreerAccount() {
    const email = document.getElementById("registratieEmail").value.trim();
    const wachtwoord = document.getElementById("registratieWachtwoord").value;
    const melding = document.getElementById("authMelding");

    if (!email || !wachtwoord) {
        melding.textContent = "Vul je e-mailadres en wachtwoord in.";
        return;
    }

    if (wachtwoord.length < 8) {
        melding.textContent = "Je wachtwoord moet minimaal 8 tekens bevatten.";
        return;
    }

    melding.textContent = "Account wordt aangemaakt...";

    const { data, error } = await supabaseClient.auth.signUp({
        email: email,
        password: wachtwoord,
        options: {
            emailRedirectTo: window.location.origin + window.location.pathname
        }
    });

    if (error) {
        melding.textContent = error.message;
        return;
    }

    melding.textContent =
        "Account aangemaakt! Controleer je e-mail om je account te bevestigen.";
}


async function logIn() {
    const email = document.getElementById("loginEmail").value.trim();
    const wachtwoord = document.getElementById("loginWachtwoord").value;
    const melding = document.getElementById("authMelding");

    if (!email || !wachtwoord) {
        melding.textContent = "Vul je e-mailadres en wachtwoord in.";
        return;
    }

    melding.textContent = "Bezig met inloggen...";

    const { error } = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: wachtwoord
    });

    if (error) {
        melding.textContent = error.message;
        return;
    }

    melding.textContent = "Inloggen gelukt. Even laden...";
    location.reload();
}

async function wachtwoordVergeten() {
    const email = document.getElementById("loginEmail").value.trim();
    const melding = document.getElementById("authMelding");

    if (!email) {
        melding.textContent = "Vul eerst je e-mailadres in.";
        return;
    }

    melding.textContent = "Herstellink wordt verstuurd...";

    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: "https://mijnlesadministratie.nl/reset-wachtwoord.html"
    });

    if (error) {
        console.error("Wachtwoordherstel fout:", error);
        melding.textContent = "Versturen mislukt. Probeer het opnieuw.";
        return;
    }

    melding.textContent =
        "Er is een e-mail verstuurd. Controleer ook je spamfolder.";
}

async function logUit() {
    const bevestigen = confirm("Weet je zeker dat je wilt uitloggen?");
    if (!bevestigen) return;

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        console.error("Uitloggen mislukt:", error);
        alert("Uitloggen is niet gelukt. Probeer het opnieuw.");
        return;
    }

    localStorage.removeItem("lessen");
    localStorage.removeItem("activiteiten");

    location.reload();
}

async function verwijderAccount() {

    // Huidige gebruiker controleren
    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        toonMelding("Je bent niet ingelogd.");
        return;
    }

    // Eerste bevestiging
    const bevestiging = confirm(
        "LET OP!\n\n" +
        "Je staat op het punt je account definitief te verwijderen.\n\n" +
        "Al je lessen, activiteiten, seizoenen, instellingen en back-ups worden verwijderd.\n\n" +
        "Deze actie kan niet ongedaan worden gemaakt.\n\n" +
        "Wil je doorgaan?"
    );

    if (!bevestiging) return;

    // Tweede bevestiging via e-mailadres
    const invoer = prompt(
        "Typ je e-mailadres om de verwijdering te bevestigen:\n\n" +
        user.email
    );

    if (invoer === null) return;

    if (invoer.trim().toLowerCase() !== user.email.toLowerCase()) {
    alert("Het e-mailadres komt niet overeen. Er is niets verwijderd.");
    return;
}

if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. Je account kon niet worden verwijderd.");
    return;
}

    try {

        const { data, error } =
            await supabaseClient.functions.invoke(
                "verwijder-account",
                {
                    method: "POST"
                }
            );

        if (error) {
            console.error("Account verwijderen mislukt:", error);
            alert(
                "Account verwijderen is mislukt.\n\n" +
                "Controleer de foutmelding in de console."
            );
            return;
        }

        if (!data?.success) {
            alert("Het account kon niet worden verwijderd.");
            return;
        }

        // Lokale gegevens opruimen
        localStorage.removeItem("lessen");
        localStorage.removeItem("activiteiten");

        await supabaseClient.auth.signOut({ scope: "local" });

        alert("Je account is definitief verwijderd.");

        location.reload();

    } catch (error) {

        console.error("Onverwachte fout bij accountverwijdering:", error);

        alert(
            "Er is een onverwachte fout opgetreden.\n" +
            "Controleer de status van je account voordat je opnieuw probeert."
        );
    }
}

// =========================
// Instellingen laden uit Supabase
// =========================


async function laadInstellingenUitSupabase(user = huidigeGebruiker) {

    if (!user) {
        console.error("Geen ingelogde gebruiker beschikbaar.");
        return false;
    }

    const { data, error } = await supabaseClient
        .from("Instellingen")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

    if (error) {
        console.error("Instellingen ophalen mislukt:", error);
        return false;
    }

    if (!data) {
        const { error: insertError } = await supabaseClient
            .from("Instellingen")
            .insert({
                user_id: user.id,
                prive_tarief: 0,
                groep_tarief: 0,
                btw_percentage: 0,
                seizoen_weken: 0,
                app_naam: "Mijn lesadministratie"
            });

        if (insertError) {
            console.error("Standaardinstellingen aanmaken mislukt:", insertError);
            return false;
        }

       return await laadInstellingenUitSupabase(user);
    }

    priveTarief = Number(data.prive_tarief);
    groepTarief = Number(data.groep_tarief);
    btwPercentage = Number(data.btw_percentage);
    seizoenWeken = Number(data.seizoen_weken);
    appNaam = data.app_naam || "Mijn lesadministratie";
    localStorage.setItem("appNaam", appNaam);

    document.getElementById("seizoenWeken").value = seizoenWeken;
    document.getElementById("appNaamTitel").textContent = appNaam;

        document.title = appNaam;

    return true;
}


async function maakStandaardCategorieenAan(user = huidigeGebruiker) {

    if (!user) {
        console.error("Geen ingelogde gebruiker beschikbaar.");
        return false;
    }

    const { data: bestaandeCategorieen, error: laadError } =
        await supabaseClient
            .from("Categorieen")
            .select("id, naam, categorie_type, volgorde")
            .eq("user_id", user.id);

    if (laadError) {
        console.error("Categorieën controleren mislukt:", laadError);
        return false;
    }

    const categorieenBestaan = bestaandeCategorieen || [];

    const hoogsteVolgorde = categorieenBestaan.reduce(
        (hoogste, categorie) =>
            Math.max(hoogste, Number(categorie.volgorde) || 0),
        0
    );

    const nieuweCategorieen = [];

    // Nieuwe gebruiker: standaard lescategorieën toevoegen.
    if (categorieenBestaan.length === 0) {

        nieuweCategorieen.push(
            {
                user_id: user.id,
                naam: "Privéles",
                categorie_type: "les",
                tarief: 0,
                btw_percentage: 21,
                actief: true,
                telt_mee_seizoen: true,
                volgorde: 1
            },
            {
                user_id: user.id,
                naam: "Groepsles",
                categorie_type: "les",
                tarief: 0,
                btw_percentage: 21,
                actief: true,
                telt_mee_seizoen: true,
                volgorde: 2
            }
        );
    }

    // Controleren of Vakantie al bestaat.
    const vakantieBestaat = categorieenBestaan.some(categorie =>
        categorie.naam.trim().toLowerCase() === "vakantie" &&
        categorie.categorie_type === "uitval"
    );

    if (!vakantieBestaat) {

        nieuweCategorieen.push({
            user_id: user.id,
            naam: "Vakantie",
            categorie_type: "uitval",
            tarief: 0,
            btw_percentage: 0,
            actief: true,
            telt_mee_seizoen: false,
            volgorde: hoogsteVolgorde + nieuweCategorieen.length + 1
        });
    }

    // Alleen ontbrekende categorieën opslaan.
    if (nieuweCategorieen.length > 0) {

        const { error: insertError } = await supabaseClient
            .from("Categorieen")
            .insert(nieuweCategorieen);

        if (insertError) {
            console.error(
                "Standaardcategorieën aanmaken mislukt:",
                insertError
            );
            return false;
        }

        console.log("Ontbrekende standaardcategorieën aangemaakt.");
    }

    return true;
}


async function laadCategorieenUitSupabase(user = huidigeGebruiker) {

    if (!user) {
        console.error("Geen ingelogde gebruiker beschikbaar.");
        return false;
    }

    const { data, error } = await supabaseClient
        .from("Categorieen")
        .select("*")
        .eq("user_id", user.id)
        .order("volgorde", { ascending: true });

    if (error) {
        console.error("Categorieën laden mislukt:", error);
        return false;
    }

    categorieen = data || [];

    console.log("Categorieën geladen:", categorieen);

    return true;
}

function updateCategorieFormulier() {
    const type = document.getElementById("categorieType").value;

    const lesVelden = document.getElementById("categorieLesVelden");
    const titel = document.getElementById("categorieFormulierTitel");

    if (type === "uitval") {
        lesVelden.style.display = "none";
        titel.textContent = "Nieuwe uitvalcategorie toevoegen";
    } else {
        lesVelden.style.display = "block";
        titel.textContent = "Nieuwe lescategorie toevoegen";
    }
}

async function slaNieuweCategorieOp() {

    const naam = document.getElementById("categorieNaam").value.trim();
const categorieType = document.getElementById("categorieType").value;

const tariefVeld = document.getElementById("categorieTarief");
const btwVeld = document.getElementById("categorieBtw");

const tarief = categorieType === "les"
    ? Number(tariefVeld.value)
    : 0;

const btw = categorieType === "les"
    ? Number(btwVeld.value)
    : 0;

const teltMeeSeizoen = categorieType === "les"
    ? document.getElementById("categorieTeltMeeSeizoen").checked
    : false;

const toonInLesblok =
    document.getElementById("categorieToonInLesblok").checked;
    
    if (!naam) {
        toonMelding("Vul een categorienaam in.");
        return;
    }

   if (categorieType === "les") {

    if (
        tariefVeld.value === "" ||
        !Number.isFinite(tarief) ||
        tarief < 0
    ) {
        toonMelding("Vul een geldig tarief in.");
        return;
    }

    if (
        btwVeld.value === "" ||
        !Number.isFinite(btw) ||
        btw < 0 ||
        btw > 100
    ) {
        toonMelding("Vul een geldig btw-percentage in.");
        return;
    }
}

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        console.error("Gebruiker ophalen mislukt:", userError);
        toonMelding("Je bent niet ingelogd.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De categorie kon niet worden opgeslagen.");
    return;
}

        let opslagFout = null;

    if (teBewerkenCategorieId !== null) {

        const { error } = await supabaseClient
            .from("Categorieen")
           .update({
    naam: naam,
    categorie_type: categorieType,
    tarief: tarief,
    btw_percentage: btw,
    telt_mee_seizoen: teltMeeSeizoen,
    toon_in_lesblok: toonInLesblok
})
            .eq("id", teBewerkenCategorieId)
            .eq("user_id", user.id);

        opslagFout = error;

    } else {

        const hoogsteVolgorde = categorieen.reduce(
            (hoogste, categorie) =>
                Math.max(hoogste, Number(categorie.volgorde) || 0),
            0
        );

        const { error } = await supabaseClient
            .from("Categorieen")
.insert([{
    user_id: user.id,
    naam: naam,
    categorie_type: categorieType,
    tarief: tarief,
    btw_percentage: btw,
    actief: true,
    telt_mee_seizoen: teltMeeSeizoen,
    toon_in_lesblok: toonInLesblok,
    volgorde: hoogsteVolgorde + 1
}]);

        opslagFout = error;
    }

    if (opslagFout) {
    console.error("Categorie opslaan mislukt:", opslagFout);
    toonMelding("Categorie opslaan mislukt.");
    return;
}

    await laadCategorieenUitSupabase();
    toonCategorieenBeheer();

    document.getElementById("categorieNaam").value = "";
    document.getElementById("categorieTarief").value = "";
    document.getElementById("categorieBtw").value = "21";
    document.getElementById("categorieTeltMeeSeizoen").checked = true;
    document.getElementById("categorieToonInLesblok").checked = true;

    teBewerkenCategorieId = null;

    verbergNieuwCategorieFormulier();
}

function toonCategorieenBeheer() {

    const lesLijst = document.getElementById("categorieenLesLijst");
    const uitvalLijst = document.getElementById("categorieenUitvalLijst");

    if (!lesLijst || !uitvalLijst) {
        console.error("Categorieënlijsten niet gevonden.");
        return;
    }

    const lesCategorieen = categorieen.filter(
        categorie => categorie.categorie_type === "les"
    );

    const uitvalCategorieen = categorieen.filter(
        categorie => categorie.categorie_type === "uitval"
    );

    function maakCategorieKaarten(items) {

        if (items.length === 0) {
            return `
                <p class="instellingen-uitleg">
                    Je hebt nog geen categorieën in deze groep.
                </p>
            `;
        }

        return items.map(categorie => `
            <div class="categorie-beheer-item">
                <div>
                    <strong>${esc(categorie.naam)}</strong>

                    <p>
                        ${categorie.categorie_type === "uitval"
                            ? "Uitvalcategorie"
                            : `${euro(categorie.tarief)} · ${categorie.btw_percentage}% btw`}
                    </p>

                    <small>
                        ${categorie.actief ? "Actief" : "Uitgeschakeld"}
                    </small>

                    <button
                        type="button"
                        class="categorie-status-knop ${categorie.actief ? "categorie-status-uitschakelen" : "categorie-status-activeren"}"
                        onclick="wijzigCategorieStatus(${categorie.id})">
                        ${categorie.actief ? "Uitschakelen" : "Activeren"}
                    </button>
                </div>

                <div class="categorie-beheer-acties">
    <button
        type="button"
        class="categorie-bewerk-knop"
        onclick="bewerkCategorie(${categorie.id})">
        Bewerken
    </button>

    <button
        type="button"
        class="categorie-verwijder-knop"
        onclick="verwijderCategorie(${categorie.id})">
        Verwijderen
    </button>
</div>
            </div>
        `).join("");
    }

    lesLijst.innerHTML = maakCategorieKaarten(lesCategorieen);
    uitvalLijst.innerHTML = maakCategorieKaarten(uitvalCategorieen);
}

function wisselCategorieTab(tab) {

    const les = document.getElementById("categorieTabLes");
    const uitval = document.getElementById("categorieTabUitval");

    const knoppen = document.querySelectorAll(
        ".categorie-tabs .seizoen-tab"
    );

    if (!les || !uitval || knoppen.length !== 2) {
        console.error("Categorie-tabbladen niet gevonden.");
        return;
    }

    les.classList.remove("actief");
    uitval.classList.remove("actief");

    knoppen.forEach(knop => {
        knop.classList.remove("actief");
    });

    if (tab === "les") {
        les.classList.add("actief");
        knoppen[0].classList.add("actief");
    }

    if (tab === "uitval") {
        uitval.classList.add("actief");
        knoppen[1].classList.add("actief");
    }
}

async function wijzigCategorieStatus(categorieId) {

    const categorie = categorieen.find(
        item => Number(item.id) === Number(categorieId)
    );

    if (!categorie) {
        toonMelding("Categorie niet gevonden.");
        return;
    }

    const nieuweStatus = !categorie.actief;

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        console.error("Gebruiker ophalen mislukt:", userError);
        toonMelding("Je bent niet ingelogd.");
        return;
    }

    const { error } = await supabaseClient
        .from("Categorieen")
        .update({
            actief: nieuweStatus
        })
        .eq("id", categorie.id)
        .eq("user_id", user.id);

    if (error) {
        console.error("Categorie status wijzigen mislukt:", error);
        toonMelding("Wijzigen van categorie mislukt.");
        return;
    }

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De categoriewijziging kon niet worden opgeslagen.");
    return;
    }

    const geladen = await laadCategorieenUitSupabase();

    if (!geladen) {
        toonMelding("Categorieën opnieuw laden mislukt.");
        return;
    }

    toonCategorieenBeheer();

    toonMelding(
        nieuweStatus
            ? "Categorie geactiveerd."
            : "Categorie uitgeschakeld."
    );
}

async function verwijderCategorie(categorieId) {

    const categorie = categorieen.find(
        item => Number(item.id) === Number(categorieId)
    );

    if (!categorie) {
        toonMelding("Categorie niet gevonden.");
        return;
    }

    const bevestigd = confirm(
        `Weet je zeker dat je de categorie "${categorie.naam}" wilt verwijderen?`
    );

    if (!bevestigd) return;

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. De categorie kon niet worden verwijderd.");
    return;
}

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        console.error("Gebruiker ophalen mislukt:", userError);
        toonMelding("Je bent niet ingelogd.");
        return;
    }

    const { count, error: controleFout } = await supabaseClient
        .from("Lessen")
        .select("id", { count: "exact", head: true })
        .eq("categorie_id", categorieId)
        .eq("user_id", user.id);

    if (controleFout) {
        console.error("Controleren van categoriegebruik mislukt:", controleFout);
        toonMelding("Categoriegebruik controleren mislukt.");
        return;
    }

    if (count > 0) {
        toonMelding(
            "Deze categorie kan niet verwijderd worden, omdat er registraties aan gekoppeld zijn. Schakel de categorie eventueel uit."
        );
        return;
    }

    const { error } = await supabaseClient
        .from("Categorieen")
        .delete()
        .eq("id", categorieId)
        .eq("user_id", user.id);

    if (error) {
        console.error("Categorie verwijderen mislukt:", error);
        toonMelding("Categorie verwijderen mislukt.");
        return;
    }

    await laadCategorieenUitSupabase();
    toonCategorieenBeheer();

    toonMelding("Categorie verwijderd.");
}

function bewerkCategorie(categorieId) {

    const categorie = categorieen.find(
        item => Number(item.id) === Number(categorieId)
    );

    if (!categorie) {
        toonMelding("Categorie niet gevonden.");
        return;
    }

    teBewerkenCategorieId = categorie.id;

document.getElementById("categorieType").value =
    categorie.categorie_type || "les";

updateCategorieFormulier();

document.getElementById("categorieNaam").value = categorie.naam;
document.getElementById("categorieTarief").value = categorie.tarief;
document.getElementById("categorieBtw").value = categorie.btw_percentage;
document.getElementById("categorieTeltMeeSeizoen").checked =
    categorie.telt_mee_seizoen;
document.getElementById("categorieToonInLesblok").checked =
    categorie.toon_in_lesblok !== false;    

    document.getElementById("nieuweCategorieFormulier").style.display = "block";
    document.getElementById("nieuweCategorieKnop").style.display = "none";
    document.getElementById("nieuweCategorieFormulier").scrollIntoView({
    behavior: "smooth",
    block: "center"
});

}

function toonNieuwCategorieFormulier() {

    teBewerkenCategorieId = null;

    document.getElementById("categorieType").value = "les";

    document.getElementById("categorieNaam").value = "";
    document.getElementById("categorieTarief").value = "";
    document.getElementById("categorieBtw").value = "21";
    document.getElementById("categorieTeltMeeSeizoen").checked = true;
    document.getElementById("categorieToonInLesblok").checked = true;

    updateCategorieFormulier();

    document.getElementById("nieuweCategorieFormulier").style.display = "block";
    document.getElementById("nieuweCategorieKnop").style.display = "none";
}

function verbergNieuwCategorieFormulier() {
    document.getElementById("nieuweCategorieFormulier").style.display = "none";
    document.getElementById("nieuweCategorieKnop").style.display = "block";
}

// =========================
// BACK-UP EXPORT EN IMPORT
// =========================

document.getElementById("btn-backup-export")
    ?.addEventListener("click", exporteerBackup);

document.getElementById("btn-backup-import")
    ?.addEventListener("click", () => {
        document.getElementById("backup-file-input").click();
    });

document.getElementById("backup-file-input")
    ?.addEventListener("change", importeerBackup);



async function exporteerBackup() {

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        toonMelding("Je moet ingelogd zijn.");
        return;
    }

    const [
    lessenResultaat,
    activiteitenResultaat,
    instellingenResultaat,
    seizoenenResultaat,
    categorieenResultaat
] = await Promise.all([

    supabaseClient
        .from("Lessen")
        .select("*")
        .eq("user_id", user.id),

    supabaseClient
        .from("Activiteiten")
        .select("*")
        .eq("user_id", user.id),

    supabaseClient
        .from("Instellingen")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),

    supabaseClient
        .from("Seizoenen")
        .select("*")
        .eq("user_id", user.id),

    supabaseClient
        .from("Categorieen")
        .select("*")
        .eq("user_id", user.id)

]);

    if (
    lessenResultaat.error ||
    activiteitenResultaat.error ||
    instellingenResultaat.error ||
    seizoenenResultaat.error ||
    categorieenResultaat.error
) {
        console.error(
            lessenResultaat.error,
            activiteitenResultaat.error,
            instellingenResultaat.error,
            seizoenenResultaat.error,
            categorieenResultaat.error 
        );

        toonMelding("Back-up maken mislukt.");
        return;
    }

    const backup = {
    versie: 3,
    backup_id: crypto.randomUUID(),
    datum: new Date().toISOString(),
    lessen: lessenResultaat.data || [],
    activiteiten: activiteitenResultaat.data || [],
    instellingen: instellingenResultaat.data || null,
    seizoenen: seizoenenResultaat.data || [],
    categorieen: categorieenResultaat.data || []
};

    const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
        `lesadministratie-backup-${vandaag()}.json`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    toonMelding("Back-up geëxporteerd.");
}



async function importeerBackup(event) {

    const bestand = event.target.files[0];

    if (!bestand) return;

    try {

        const inhoud = await bestand.text();
        const backup = JSON.parse(inhoud);

        // Back-up controleren
        if (
            !backup ||
            ![1, 2, 3].includes(backup.versie) ||
            !Array.isArray(backup.lessen) ||
            !Array.isArray(backup.activiteiten) ||
            (backup.versie >= 2 && !Array.isArray(backup.seizoenen)) ||
            (backup.versie >= 3 && !Array.isArray(backup.categorieen))
        ) {
            throw new Error("Ongeldige back-up.");
        }

        const bevestiging = confirm(
            "Weet je zeker dat je deze back-up wilt herstellen? " +
            "De gegevens worden toegevoegd aan je administratie."
        );

        if (!bevestiging) return;

        // Gebruiker controleren
        const { data: { user }, error: userError } =
            await supabaseClient.auth.getUser();

        if (userError || !user) {
            throw new Error("Je moet ingelogd zijn.");
        }

        // Laadscherm tonen tijdens het herstellen
const laadOverlay = document.getElementById("backupLaadOverlay");

if (laadOverlay) {
    laadOverlay.classList.add("zichtbaar");
}

// Herstel uitvoeren als één database-transactie
const { data, error } = await supabaseClient.rpc(
    "herstel_backup",
    {
        p_backup: backup
    }
);

        if (error) throw error;

        if (!data || data.succes !== true) {
            throw new Error("Het herstellen van de back-up is mislukt.");
        }

        console.log("Back-up succesvol hersteld:", data);

        toonMelding("Back-up succesvol hersteld.");

        // Gegevens opnieuw laden
        window.location.reload();

    } catch (error) {

        console.error("Back-up herstellen mislukt:", error);

        toonMelding(
            error.message || "Het herstellen van de back-up is mislukt."
        );

   } finally {

    // Laadscherm verbergen
    const laadOverlay = document.getElementById("backupLaadOverlay");

    if (laadOverlay) {
        laadOverlay.classList.remove("zichtbaar");
    }

    // Bestand opnieuw kunnen selecteren
    event.target.value = "";
}
}

async function annuleerGeplandSeizoen(seizoenId) {

    const bevestiging = confirm(
        "Weet je zeker dat je dit geplande seizoen wilt annuleren?\n\nDit kan niet ongedaan worden gemaakt."
    );

    if (!bevestiging) return;

    if (!navigator.onLine) {
    toonMelding("Geen internetverbinding. Het seizoen kon niet worden geannuleerd.");
    return;
    }

    const { data, error } = await supabaseClient.rpc(
        "annuleer_gepland_seizoen",
        {
            p_seizoen_id: String(seizoenId)
        }
    );

    if (error) {
        console.error("Seizoen annuleren mislukt:", error);

        if (error.message.includes("gekoppelde lessen")) {
    toonMelding(
        "Dit seizoen kan niet worden geannuleerd omdat er nog lessen aan gekoppeld zijn."
    );
} else {
    toonMelding("Seizoen annuleren mislukt.");
}
        return;
    }

    toonMelding("Seizoen succesvol geannuleerd.");

    await laadEerdereSeizoenen();
}

// =====================================
// THEMA INSTELLEN EN OPSLAAN
// =====================================

function stelThemaIn(thema) {
    document.documentElement.setAttribute("data-theme", thema);
    localStorage.setItem("appThema", thema);
}

// Thema laden bij openen van de app
document.addEventListener("DOMContentLoaded", () => {
    const opgeslagenThema = localStorage.getItem("appThema") || "dark";

    stelThemaIn(opgeslagenThema);

    const themaKeuze = document.getElementById("themaKeuze");

    if (themaKeuze) {
        themaKeuze.value = opgeslagenThema;

        themaKeuze.addEventListener("change", () => {
            stelThemaIn(themaKeuze.value);
        });
    }
});


