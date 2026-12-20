package com.example.demo.config;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.example.demo.models.Article;
import com.example.demo.models.Category;
import com.example.demo.models.Role;
import com.example.demo.models.StockEntry;
import com.example.demo.models.StockExit;
import com.example.demo.models.Supplier;
import com.example.demo.models.User;
import com.example.demo.repositories.ArticleRepository;
import com.example.demo.repositories.CategoryRepository;
import com.example.demo.repositories.RoleRepository;
import com.example.demo.repositories.StockEntryRepository;
import com.example.demo.repositories.StockExitRepository;
import com.example.demo.repositories.SupplierRepository;
import com.example.demo.repositories.UserRepository;

@Component
public class DataInitializer implements CommandLineRunner {

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final CategoryRepository categoryRepository;
    private final SupplierRepository supplierRepository;
    private final ArticleRepository articleRepository;
    private final StockEntryRepository stockEntryRepository;
    private final StockExitRepository stockExitRepository;

    public DataInitializer(
            RoleRepository roleRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            CategoryRepository categoryRepository,
            SupplierRepository supplierRepository,
            ArticleRepository articleRepository,
            StockEntryRepository stockEntryRepository,
            StockExitRepository stockExitRepository) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.categoryRepository = categoryRepository;
        this.supplierRepository = supplierRepository;
        this.articleRepository = articleRepository;
        this.stockEntryRepository = stockEntryRepository;
        this.stockExitRepository = stockExitRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        Role adminRole = ensureRole("ADMIN");
        ensureRole("MANAGER");
        Role userRole = ensureRole("USER");

        if (userRepository.count() == 0) {
            User admin = new User();
            admin.setName("admin");
            admin.setEmail("admin@inventory.local");
            admin.setPassword(passwordEncoder.encode("admin123"));
            admin.setRole("ADMIN");
            admin.setRoles(new ArrayList<>(List.of(adminRole)));
            userRepository.save(admin);

            User demoUser = new User();
            demoUser.setName("operator");
            demoUser.setEmail("operator@inventory.local");
            demoUser.setPassword(passwordEncoder.encode("user123"));
            demoUser.setRole("USER");
            demoUser.setRoles(new ArrayList<>(List.of(userRole)));
            userRepository.save(demoUser);
        }

        if (categoryRepository.count() == 0 && supplierRepository.count() == 0 && articleRepository.count() == 0) {
            Category electronics = categoryRepository.save(new Category(null, "Electronics", "Sensors, microcontrollers & hardware"));
            Category office = categoryRepository.save(new Category(null, "Office Supplies", "Desks, chairs, printers & consumables"));
            Category networking = categoryRepository.save(new Category(null, "Networking", "Switches, routers, cables & access points"));

            Supplier techCorp = supplierRepository.save(new Supplier(null, "TechCorp Global", "sales@techcorp.io", "120 Innovation Way", "+1-555-0101"));
            Supplier atlasSupply = supplierRepository.save(new Supplier(null, "Atlas Industrial", "orders@atlassupply.com", "45 Harbor Blvd", "+1-555-0142"));
            Supplier netWave = supplierRepository.save(new Supplier(null, "NetWave Systems", "support@netwave.net", "88 Fiber Ave", "+1-555-0199"));

            Article laptop = articleRepository.save(new Article(null, "ThinkPad X1 Carbon", "14-inch business ultrabook", 24, 1499.00, electronics, techCorp, "8901001001"));
            Article monitor = articleRepository.save(new Article(null, "Dell UltraSharp 27\"", "4K USB-C hub monitor", 7, 549.00, electronics, techCorp, "8901001002"));
            Article router = articleRepository.save(new Article(null, "Cisco Catalyst Switch", "24-port managed gigabit switch", 3, 890.00, networking, netWave, "8901002001"));
            Article cable = articleRepository.save(new Article(null, "Cat6A Patch Cable (10m)", "Shielded ethernet cable", 0, 14.50, networking, netWave, "8901002002"));
            Article chair = articleRepository.save(new Article(null, "Ergonomic Mesh Chair", "Adjustable lumbar support", 15, 329.00, office, atlasSupply, "8901003001"));
            Article toner = articleRepository.save(new Article(null, "LaserJet Toner Cartridge", "High-yield black toner", 5, 89.99, office, atlasSupply, "8901003002"));

            Instant now = Instant.now();
            stockEntryRepository.save(new StockEntry(null, laptop, 30, Date.from(now.minus(25, ChronoUnit.DAYS)), techCorp));
            stockEntryRepository.save(new StockEntry(null, monitor, 12, Date.from(now.minus(18, ChronoUnit.DAYS)), techCorp));
            stockEntryRepository.save(new StockEntry(null, router, 8, Date.from(now.minus(12, ChronoUnit.DAYS)), netWave));
            stockEntryRepository.save(new StockEntry(null, chair, 20, Date.from(now.minus(7, ChronoUnit.DAYS)), atlasSupply));

            stockExitRepository.save(new StockExit(null, laptop, 6, Date.from(now.minus(10, ChronoUnit.DAYS)), "Engineering Dept"));
            stockExitRepository.save(new StockExit(null, monitor, 5, Date.from(now.minus(6, ChronoUnit.DAYS)), "Design Studio"));
            stockExitRepository.save(new StockExit(null, router, 5, Date.from(now.minus(4, ChronoUnit.DAYS)), "Server Room B"));
            stockExitRepository.save(new StockExit(null, chair, 5, Date.from(now.minus(2, ChronoUnit.DAYS)), "Floor 3"));
            stockExitRepository.save(new StockExit(null, toner, 2, Date.from(now.minus(1, ChronoUnit.DAYS)), "Admin Office"));
        }
    }

    private Role ensureRole(String name) {
        return roleRepository.findByName(name)
                .orElseGet(() -> roleRepository.save(new Role(null, name)));
    }
}
