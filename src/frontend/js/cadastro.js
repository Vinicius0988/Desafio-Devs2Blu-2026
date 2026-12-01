(() => {
  const STORAGE_KEY = "agroboi_animais";
  const $ = (id) => document.getElementById(id);
  const form = $("animalForm");
  const modal = $("animalModal");
  let animals = loadAnimals();

  function loadAnimals() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(data) ? data : [];
    } catch { return []; }
  }
  function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(animals)); }
  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  }
  function dateBR(value) {
    if (!value) return "—";
    const [year, month, day] = value.split("-");
    return `${day}/${month}/${year}`;
  }
  function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("show");
    window.setTimeout(() => toast.classList.remove("show"), 2500);
  }
  function render() {
    const search = $("searchInput").value.trim().toLowerCase();
    const sex = $("sexFilter").value;
    const status = $("statusFilter").value;
    const filtered = animals.filter(animal => {
      const text = `${animal.tag} ${animal.name} ${animal.breed}`.toLowerCase();
      return text.includes(search) && (!sex || animal.sex === sex) && (!status || animal.status === status);
    });

    $("totalAnimals").textContent = animals.length;
    $("femaleCount").textContent = animals.filter(a => a.sex === "Fêmea").length;
    $("maleCount").textContent = animals.filter(a => a.sex === "Macho").length;
    $("activeCount").textContent = animals.filter(a => a.status === "Ativo").length;
    $("recordCount").textContent = `${filtered.length} ${filtered.length === 1 ? "registro" : "registros"}`;

    $("animalTableBody").innerHTML = filtered.map(animal => `
      <tr>
        <td><span class="animal-id">${escapeHTML(animal.tag)}</span><span class="animal-sub">${escapeHTML(animal.name || "Sem nome")}</span></td>
        <td>${escapeHTML(animal.breed)}</td>
        <td>${escapeHTML(animal.sex)}</td>
        <td>${dateBR(animal.birthDate)}</td>
        <td>${animal.weight ? `${escapeHTML(animal.weight)} kg` : "—"}</td>
        <td><span class="status-pill status-${escapeHTML(animal.status)}">${escapeHTML(animal.status)}</span></td>
        <td><div class="actions"><button class="small-btn" data-action="edit" data-id="${escapeHTML(animal.id)}">Editar</button><button class="small-btn delete" data-action="delete" data-id="${escapeHTML(animal.id)}">Excluir</button></div></td>
      </tr>`).join("");
    $("emptyState").classList.toggle("visible", filtered.length === 0);
    $("animalTableBody").parentElement.style.display = filtered.length ? "" : "none";
  }
  function openModal(animal = null) {
    form.reset();
    $("formError").textContent = "";
    $("animalId").value = animal?.id || "";
    $("modalTitle").textContent = animal ? "Editar animal" : "Novo animal";
    if (animal) {
      $("tag").value = animal.tag || "";
      $("animalName").value = animal.name || "";
      $("breed").value = animal.breed || "";
      $("sex").value = animal.sex || "";
      $("birthDate").value = animal.birthDate || "";
      $("weight").value = animal.weight || "";
      $("purpose").value = animal.purpose || "";
      $("status").value = animal.status || "Ativo";
      $("notes").value = animal.notes || "";
    } else {
      $("status").value = "Ativo";
    }
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    $("tag").focus();
  }
  function closeModal() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }

  $("newAnimalBtn").addEventListener("click", () => openModal());
  $("emptyNewBtn").addEventListener("click", () => openModal());
  $("closeModalBtn").addEventListener("click", closeModal);
  $("cancelBtn").addEventListener("click", closeModal);
  modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeModal(); });
  ["searchInput", "sexFilter", "statusFilter"].forEach(id => $(id).addEventListener("input", render));

  form.addEventListener("submit", event => {
    event.preventDefault();
    const id = $("animalId").value;
    const tag = $("tag").value.trim();
    const duplicate = animals.some(a => a.tag.toLowerCase() === tag.toLowerCase() && a.id !== id);
    if (duplicate) {
      $("formError").textContent = "Já existe um animal cadastrado com essa identificação.";
      $("tag").focus();
      return;
    }
    const weightValue = $("weight").value;
    const animal = {
      id: id || (window.crypto?.randomUUID?.() || `animal-${Date.now()}`),
      tag,
      name: $("animalName").value.trim(),
      breed: $("breed").value.trim(),
      sex: $("sex").value,
      birthDate: $("birthDate").value,
      weight: weightValue === "" ? "" : Number(weightValue),
      purpose: $("purpose").value,
      status: $("status").value,
      notes: $("notes").value.trim(),
      updatedAt: new Date().toISOString()
    };
    if (id) {
      animals = animals.map(a => a.id === id ? animal : a);
      showToast("Cadastro atualizado com sucesso.");
    } else {
      animal.createdAt = new Date().toISOString();
      animals.unshift(animal);
      showToast("Animal cadastrado com sucesso.");
    }
    save();
    closeModal();
    render();
  });

  $("animalTableBody").addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const animal = animals.find(a => a.id === button.dataset.id);
    if (!animal) return;
    if (button.dataset.action === "edit") openModal(animal);
    if (button.dataset.action === "delete") {
      if (!window.confirm(`Deseja realmente excluir o animal ${animal.tag}?`)) return;
      animals = animals.filter(a => a.id !== animal.id);
      save();
      render();
      showToast("Cadastro excluído.");
    }
  });

  render();
})();