import React, { useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import * as XLSX from "xlsx";
import deployment from "./contract.json";

const RPC_URL = "http://127.0.0.1:8545";
const CHAIN_ID = 31337;
const STATUSES = ["Reported", "Assigned", "InProgress", "Resolved", "Closed"];
const PRIORITIES = ["Low", "Medium", "High"];
const REQUIRED_COLUMNS = ["issueId", "issueType", "location", "description", "reportDate", "priority", "reportedBy", "assignedTo", "status"];
const emptyForm = { issueId: "", issueType: "", location: "", description: "", reportDate: "", priority: "Medium", reportedBy: "" };

function shortAddress(address) {
  return address ? `${address.slice(0, 7)}...${address.slice(-5)}` : "";
}

function errorText(error) {
  const message = error?.shortMessage || error?.reason || error?.info?.error?.message || error?.message || "Opération impossible";
  return String(message).replace(/\s*\(action=.*$/s, "").slice(0, 240);
}

function normalizeRow(row) {
  const result = {};
  for (const key of REQUIRED_COLUMNS) result[key] = String(row[key] ?? "").trim();
  return result;
}

function validateRow(row, knownIds, idsInFile) {
  const errors = [];
  for (const key of ["issueId", "issueType", "location", "description", "reportDate", "priority", "reportedBy", "status"]) {
    if (!row[key]) errors.push(`${key} vide`);
  }
  if (row.reportDate && !/^\d{4}-\d{2}-\d{2}$/.test(row.reportDate)) errors.push("date attendue : AAAA-MM-JJ");
  if (row.priority && !PRIORITIES.includes(row.priority)) errors.push("priorité invalide");
  if (row.status && !STATUSES.includes(row.status)) errors.push("statut invalide");
  if (row.status && row.status !== "Reported" && !row.assignedTo) errors.push("équipe obligatoire pour ce statut");
  if (knownIds.has(row.issueId)) errors.push("déjà sur blockchain");
  if (idsInFile.get(row.issueId) > 1) errors.push("doublon dans Excel");
  return errors;
}

export default function App() {
  const [wallet, setWallet] = useState("");
  const [municipality, setMunicipality] = useState("");
  const [issues, setIssues] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [team, setTeam] = useState("");
  const [comment, setComment] = useState("");
  const [rows, setRows] = useState([]);
  const [checked, setChecked] = useState([]);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);

  const selected = useMemo(() => issues.find(x => x.issueId === selectedId), [issues, selectedId]);
  const isMunicipality = wallet && municipality && wallet.toLowerCase() === municipality.toLowerCase();

  function notify(message, isError = false) {
    setProblem(isError);
    setNotice(message);
  }

  function publicContract() {
    if (!deployment.address || !deployment.abi?.length) throw new Error("Déploie d'abord le contrat avec npm run deploy.");
    return new ethers.Contract(deployment.address, deployment.abi, new ethers.JsonRpcProvider(RPC_URL));
  }

  async function writeContract() {
    if (!window.ethereum) throw new Error("Installe MetaMask pour effectuer une transaction.");
    const provider = new ethers.BrowserProvider(window.ethereum);
    if (Number((await provider.getNetwork()).chainId) !== CHAIN_ID) {
      throw new Error("Sélectionne le réseau Hardhat Local (31337) dans MetaMask.");
    }
    const signer = await provider.getSigner();
    const code = await provider.getCode(deployment.address);
    if (code === "0x") throw new Error("Contrat absent du réseau local. Relance npm run deploy.");
    return new ethers.Contract(deployment.address, deployment.abi, signer);
  }

  async function loadIssues() {
    setLoading(true);
    try {
      const contract = publicContract();
      const [ids, mairie] = await Promise.all([contract.getIssueIds(), contract.municipality()]);
      const safeIds = Array.from(ids);
      const data = await Promise.all(safeIds.map(id => contract.getIssue(id)));
      setMunicipality(mairie);
      setIssues(data.map(issue => ({
        issueId: issue.issueId,
        issueType: issue.issueType,
        location: issue.location,
        description: issue.description,
        reportDate: issue.reportDate,
        priority: issue.priority,
        reportedBy: issue.reportedBy,
        assignedTo: issue.assignedTo,
        status: Number(issue.status),
        reporter: issue.reporter,
        createdAt: Number(issue.createdAt)
      })));
      setSelectedId(previous => safeIds.length === 0 ? "" : (safeIds.includes(previous) ? previous : safeIds[0]));
    } catch (error) {
      notify(`Lecture impossible : ${errorText(error)}. Vérifie Hardhat Local et le déploiement.`, true);
    } finally {
      setLoading(false);
    }
  }

  async function loadHistory(id) {
    if (!id) { setHistory([]); return; }
    try {
      const result = await publicContract().getHistory(id);
      setHistory(result.map(entry => ({
        timestamp: Number(entry.timestamp),
        status: Number(entry.status),
        assignedTo: entry.assignedTo,
        comment: entry.comment,
        actor: entry.actor
      })));
    } catch (error) {
      notify(`Historique indisponible : ${errorText(error)}`, true);
    }
  }

  useEffect(() => { loadIssues(); }, []);
  useEffect(() => { loadHistory(selectedId); }, [selectedId]);
  useEffect(() => {
    if (!window.ethereum?.on) return;
    const reset = () => { setWallet(""); notify("Le compte ou le réseau MetaMask a changé. Reconnecte le wallet."); };
    window.ethereum.on("accountsChanged", reset);
    window.ethereum.on("chainChanged", reset);
    return () => {
      window.ethereum.removeListener?.("accountsChanged", reset);
      window.ethereum.removeListener?.("chainChanged", reset);
    };
  }, []);

  async function connectWallet() {
    try {
      if (!window.ethereum) throw new Error("MetaMask n'est pas installé.");
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      const provider = new ethers.BrowserProvider(window.ethereum);
      if (Number((await provider.getNetwork()).chainId) !== CHAIN_ID) throw new Error("Passe sur Hardhat Local (31337) dans MetaMask.");
      setWallet(accounts[0]);
      notify(`Compte connecté : ${shortAddress(accounts[0])}`);
    } catch (error) { notify(errorText(error), true); }
  }

  function updateForm(event) {
    const { name, value } = event.target;
    setForm(previous => ({ ...previous, [name]: value }));
  }

  async function createIssue(event) {
    event.preventDefault();
    if (Object.values(form).some(value => !String(value).trim())) return notify("Remplis tous les champs du signalement.", true);
    setBusy(true);
    try {
      const contract = await writeContract();
      const tx = await contract.createIssue(form.issueId.trim(), form.issueType.trim(), form.location.trim(), form.description.trim(), form.reportDate, form.priority, form.reportedBy.trim());
      notify("Transaction envoyée. Confirmation en cours...");
      await tx.wait();
      setForm(emptyForm);
      await loadIssues();
      setSelectedId(form.issueId.trim());
      notify(`Signalement ${form.issueId} enregistré. Transaction : ${tx.hash}`);
    } catch (error) { notify(errorText(error), true); }
    finally { setBusy(false); }
  }

  async function assignIssue(event) {
    event.preventDefault();
    if (!selectedId || !team.trim()) return notify("Sélectionne un signalement et saisis une équipe.", true);
    setBusy(true);
    try {
      const contract = await writeContract();
      const tx = await contract.assignIssue(selectedId, team.trim(), comment.trim());
      await tx.wait();
      setTeam(""); setComment("");
      await loadIssues(); await loadHistory(selectedId);
      notify(`Équipe affectée à ${selectedId}.`);
    } catch (error) { notify(errorText(error), true); }
    finally { setBusy(false); }
  }

  async function advanceStatus() {
    if (!selected || selected.status >= 4 || selected.status < 1) return;
    setBusy(true);
    try {
      const contract = await writeContract();
      const tx = await contract.updateStatus(selected.issueId, selected.status + 1, comment.trim());
      await tx.wait();
      await loadIssues(); await loadHistory(selected.issueId);
      setComment("");
      notify(`Statut mis à jour : ${STATUSES[selected.status + 1]}.`);
    } catch (error) { notify(errorText(error), true); }
    finally { setBusy(false); }
  }

  async function onFile(event) {
    const file = event.target.files?.[0];
    setRows([]); setChecked([]);
    if (!file) return;
    try {
      const bytes = await file.arrayBuffer();
      const book = XLSX.read(bytes, { type: "array" });
      const sheet = book.Sheets[book.SheetNames[0]];
      const header = (XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false })[0] || []).map(String);
      const missing = REQUIRED_COLUMNS.filter(column => !header.includes(column));
      if (missing.length) throw new Error(`Colonnes manquantes : ${missing.join(", ")}`);
      const parsed = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false }).map(normalizeRow);
      const knownIds = new Set(issues.map(issue => issue.issueId));
      const counts = new Map();
      for (const row of parsed) counts.set(row.issueId, (counts.get(row.issueId) || 0) + 1);
      const validated = parsed.map(row => ({ ...row, errors: validateRow(row, knownIds, counts) }));
      setRows(validated);
      notify(`${validated.length} lignes lues. Sélectionne les lignes valides à enregistrer.`);
    } catch (error) { notify(`Fichier invalide : ${errorText(error)}`, true); }
  }

  function toggleRow(index) {
    setChecked(previous => previous.includes(index) ? previous.filter(i => i !== index) : [...previous, index]);
  }

  async function importSelected() {
    if (!checked.length) return notify("Sélectionne au moins une ligne valide.", true);
    if (!wallet) return notify("Connecte MetaMask pour importer des signalements.", true);
    const toImport = checked.map(index => rows[index]);
    if (toImport.some(row => row.errors.length)) return notify("Une ligne sélectionnée contient une erreur.", true);
    if (!isMunicipality && toImport.some(row => row.status !== "Reported")) {
      return notify("Seule la municipalité peut importer un signalement déjà affecté ou en cours.", true);
    }
    setBusy(true);
    let completed = 0;
    try {
      const contract = await writeContract();
      for (const row of toImport) {
        // Chaque signalement est créé, puis son état est reconstruit étape par étape.
        const created = await contract.createIssue(row.issueId, row.issueType, row.location, row.description, row.reportDate, row.priority, row.reportedBy);
        notify(`Import ${completed + 1}/${toImport.length} : création de ${row.issueId}...`);
        await created.wait();
        const target = STATUSES.indexOf(row.status);
        if (target >= 1) {
          const assigned = await contract.assignIssue(row.issueId, row.assignedTo, "Affectation lors de l'import Excel");
          await assigned.wait();
          for (let step = 2; step <= target; step++) {
            const updated = await contract.updateStatus(row.issueId, step, "Mise a jour lors de l'import Excel");
            await updated.wait();
          }
        }
        completed++;
      }
      setChecked([]);
      await loadIssues();
      notify(`${completed} signalement(s) importé(s) sur la blockchain.`);
    } catch (error) {
      await loadIssues();
      notify(`${completed} import(s) terminé(s) avant l'erreur : ${errorText(error)}. Vérifie la liste avant de recommencer.`, true);
    } finally { setBusy(false); }
  }

  return (
    <div className="container">
      <div className="brand-row">
        <div className="brand-lockup"><span className="brand-mark" aria-hidden="true">✦</span><span>URBAN<span className="brand-accent">LINK</span></span></div>
        <span className="brand-project">Mini-projet · Smart City &amp; Blockchain</span>
      </div>

      <header className="topbar">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> Une ville plus attentive</p>
          <h1>Signalements<br/><span>urbains.</span></h1>
          <p className="subtitle">Une plateforme simple pour déclarer, suivre et résoudre les problèmes de la ville, ensemble.</p>
          <div className="hero-tags"><span>Suivi transparent</span><span>Historique vérifiable</span></div>
        </div>
        <div className="hero-side">
          <div className="city-art" aria-hidden="true">
            <div className="sun" />
            <div className="cloud cloud-one" /><div className="cloud cloud-two" />
            <div className="building building-one"><i/><i/><i/><i/></div>
            <div className="building building-two"><i/><i/><i/><i/><i/><i/></div>
            <div className="building building-three"><i/><i/><i/><i/></div>
            <div className="building building-four"><i/><i/><i/><i/><i/><i/></div>
            <div className="street-line" />
          </div>
          <div className="wallet-area">
            <span className="network"><span className="network-dot" /> Hardhat Local <span className="network-chain">· 31337</span></span>
            <button className="outline wallet-btn" type="button" onClick={connectWallet} disabled={busy}>
              <span aria-hidden="true">◈</span> {wallet ? `Connecté : ${shortAddress(wallet)}` : "Connecter MetaMask"}
            </button>
            {wallet && <small>{isMunicipality ? "Compte municipal" : "Compte citoyen"}</small>}
          </div>
        </div>
      </header>

      <div className="stats-grid" aria-label="Résumé des signalements">
        <div className="stat-card stat-lilac"><span className="stat-icon">▦</span><span className="stat-number">{issues.length}</span><span className="stat-label">Total des signalements</span></div>
        <div className="stat-card stat-blush"><span className="stat-icon">◌</span><span className="stat-number">{issues.filter(item => item.status === 0).length}</span><span className="stat-label">À affecter</span></div>
        <div className="stat-card stat-peach"><span className="stat-icon">↗</span><span className="stat-number">{issues.filter(item => item.status === 1 || item.status === 2).length}</span><span className="stat-label">En traitement</span></div>
        <div className="stat-card stat-mint"><span className="stat-icon">✓</span><span className="stat-number">{issues.filter(item => item.status === 3 || item.status === 4).length}</span><span className="stat-label">Résolus / clôturés</span></div>
      </div>

      <nav className="section-nav" aria-label="Navigation dans l'application">
        <a href="#create-title"><span>01</span> Déclarer</a>
        <a href="#issues-title"><span>02</span> Consulter</a>
        <a href="#mairie-title"><span>03</span> Municipalité</a>
        <a href="#import-title"><span>04</span> Import Excel</a>
      </nav>

      {notice && <div role="status" className={`notice ${problem ? "notice-error" : ""}`}>{notice}</div>}

      <section className="panel" aria-labelledby="create-title">
        <div className="section-header"><div className="section-heading"><span className="section-index">01</span><div><p className="section-kicker">Déclaration</p><h2 id="create-title">Déclarer un problème</h2></div></div><span className="section-role">Espace citoyen</span></div>
        <form onSubmit={createIssue} className="form-grid">
          <label>Identifiant unique<input name="issueId" value={form.issueId} onChange={updateForm} placeholder="CITY-2026-004" required /></label>
          <label>Type du problème<input name="issueType" value={form.issueType} onChange={updateForm} placeholder="StreetLight" required /></label>
          <label>Localisation<input name="location" value={form.location} onChange={updateForm} placeholder="Avenue Mohammed V" required /></label>
          <label>Date du signalement<input type="date" name="reportDate" value={form.reportDate} onChange={updateForm} required /></label>
          <label>Priorité<select name="priority" value={form.priority} onChange={updateForm}>{PRIORITIES.map(p => <option key={p}>{p}</option>)}</select></label>
          <label>Déclaré par (pseudonyme)<input name="reportedBy" value={form.reportedBy} onChange={updateForm} placeholder="Citizen04" required /></label>
          <label className="full">Description<textarea name="description" value={form.description} onChange={updateForm} placeholder="Décris le problème constaté..." required rows="3" /></label>
          <div className="full form-actions"><button type="submit" disabled={busy || !wallet}>Enregistrer le signalement <span aria-hidden="true">↗</span></button><small>Connexion MetaMask nécessaire pour envoyer la transaction.</small></div>
        </form>
      </section>

      <section className="panel" aria-labelledby="issues-title">
        <div className="section-header"><div className="section-heading"><span className="section-index">02</span><div><p className="section-kicker">Consultation publique</p><h2 id="issues-title">Suivi des signalements</h2></div></div><button type="button" className="outline small-button" onClick={loadIssues} disabled={loading || busy}>↻ Actualiser</button></div>
        <p className="hint">Cette partie est accessible sans connecter de wallet.</p>
        {issues.length ? <div className="issue-layout">
          <div className="issue-list">{issues.map(issue => <button key={issue.issueId} type="button" onClick={() => setSelectedId(issue.issueId)} className={`issue-card ${selectedId === issue.issueId ? "active" : ""}`}>
            <span className="issue-topline"><strong>{issue.issueId}</strong><span className={`status status-${issue.status}`}>{STATUSES[issue.status]}</span></span>
            <span className="minor">{issue.issueType} · {issue.location}</span>
          </button>)}</div>
          <div className="issue-detail">
            {selected && <>
              <h3>{selected.issueId}</h3>
              <div className="details">
                <p><b>Type :</b> {selected.issueType}</p>
                <p><b>Localisation :</b> {selected.location}</p>
                <p><b>Description :</b> {selected.description}</p>
                <p><b>Date déclarée :</b> {selected.reportDate}</p>
                <p><b>Priorité :</b> {selected.priority}</p>
                <p><b>Déclaré par :</b> {selected.reportedBy}</p>
                <p><b>Équipe :</b> {selected.assignedTo || "Non affectée"}</p>
                <p><b>Statut :</b> {STATUSES[selected.status]}</p>
                <p><b>Adresse du déclarant :</b> <code>{selected.reporter}</code></p>
              </div>
              <h3 className="history-title">Historique des interventions</h3>
              <div className="timeline">
                {history.map((item, index) => <article key={`${item.timestamp}-${index}`} className="history-entry">
                  <strong>{STATUSES[item.status]}</strong>
                  <span>{new Date(item.timestamp * 1000).toLocaleString("fr-FR")}</span>
                  {item.assignedTo && <p>Équipe : {item.assignedTo}</p>}
                  {item.comment && <p>Commentaire : {item.comment}</p>}
                  <small>Compte : <code>{item.actor}</code></small>
                </article>)}
              </div>
            </>}
          </div>
        </div> : <p className="empty">{loading ? "Chargement..." : "Aucun signalement pour le moment."}</p>}
      </section>

      <section className="panel" aria-labelledby="mairie-title">
        <div className="section-header"><div className="section-heading"><span className="section-index">03</span><div><p className="section-kicker">Interventions</p><h2 id="mairie-title">Gestion municipale</h2></div></div><span className="section-role">Accès municipal</span></div>
        {!isMunicipality ? <p className="hint">Connecte le compte ayant déployé le contrat pour affecter une équipe ou changer un statut.</p> :
          !selected ? <p className="hint">Commence par créer ou importer un signalement.</p> :
          <div className="management">
            <p>Signalement sélectionné : <b>{selected.issueId}</b> — {STATUSES[selected.status]}</p>
            {selected.status === 0 ? <form onSubmit={assignIssue} className="manage-fields">
              <label>Équipe d'intervention<input value={team} onChange={e => setTeam(e.target.value)} placeholder="UrbanTeam01" required /></label>
              <label>Commentaire (facultatif)<input value={comment} onChange={e => setComment(e.target.value)} placeholder="Équipe disponible" /></label>
              <button type="submit" disabled={busy}>Affecter l'équipe</button>
            </form> : selected.status < 4 ? <div className="manage-fields">
              <label>Commentaire sur l'intervention<input value={comment} onChange={e => setComment(e.target.value)} placeholder="Travaux commencés, réparation terminée..." /></label>
              <button type="button" disabled={busy} onClick={advanceStatus}>Passer à {STATUSES[selected.status + 1]}</button>
            </div> : <p className="hint">Ce signalement est clos.</p>}
          </div>}
      </section>

      <section className="panel" aria-labelledby="import-title">
        <div className="section-header"><div className="section-heading"><span className="section-index">04</span><div><p className="section-kicker">Import de données</p><h2 id="import-title">Importer un fichier Excel / CSV</h2></div></div><span className="section-role">SheetJS</span></div>
        <p className="hint">Sélectionne un fichier avec les neuf colonnes demandées, vérifie l'aperçu puis coche les lignes à importer.</p>
        <input type="file" accept=".xlsx,.xls,.csv" onChange={onFile} disabled={busy} />
        {rows.length > 0 && <>
          <div className="table-scroll"><table>
            <thead><tr><th>Choisir</th><th>Identifiant</th><th>Type</th><th>Localisation</th><th>Date</th><th>Priorité</th><th>Déclarant</th><th>Équipe</th><th>Statut</th><th>Validation</th></tr></thead>
            <tbody>{rows.map((row, index) => <tr key={index}>
              <td><input type="checkbox" aria-label={`Importer ${row.issueId}`} checked={checked.includes(index)} disabled={!!row.errors.length || busy} onChange={() => toggleRow(index)} /></td>
              <td>{row.issueId}</td><td>{row.issueType}</td><td>{row.location}</td><td>{row.reportDate}</td><td>{row.priority}</td><td>{row.reportedBy}</td><td>{row.assignedTo || "—"}</td><td>{row.status}</td><td className={row.errors.length ? "bad" : "good"}>{row.errors.length ? row.errors.join(", ") : "OK"}</td>
            </tr>)}</tbody>
          </table></div>
          <p className="hint">L'import crée une transaction par signalement. Pour les statuts avancés, des transactions supplémentaires reconstruisent l'affectation et l'historique. Si un fichier indique une équipe avec le statut Reported, l'équipe est seulement une proposition : le signalement reste non affecté sur la blockchain.</p>
          <button type="button" disabled={busy || !checked.length} onClick={importSelected}>Importer les {checked.length} ligne(s) sélectionnée(s)</button>
        </>}
      </section>
      <footer><span className="footer-brand">✦ URBANLINK</span><span>Données fictives · Réseau Hardhat Local · Mini-projet Smart City &amp; Blockchain</span></footer>
    </div>
  );
}
